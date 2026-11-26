/**
 * 🚀 The Blueshot Voice Health & Stability Monitor
 * Ported from Groove-UI Engine for maximum uptime and engagement.
 * 
 * FEATURES:
 * 1. Automatic 24/7 Reconnection
 * 2. Voice Channel Status Synchronization (Plays track title in VC list)
 * 3. Stall/Buffer Detection & Recovery
 */

class VoiceHealthMonitor {
    constructor(client) {
        this.client = client;
        this.healthChecks = new Map(); // guildId -> interval
        this.CHECK_INTERVAL = 3 * 60 * 1000; // 3 minutes
        this.IDLE_THRESHOLD = 10 * 60 * 1000; // 10 minutes
    }

    startMonitoring(player) {
        if (!player || !player.guildId) return;

        if (this.healthChecks.has(player.guildId)) return;

        const interval = setInterval(async () => {
            await this.performHealthCheck(player);
        }, this.CHECK_INTERVAL);

        this.healthChecks.set(player.guildId, interval);

        if (!player.data) player.data = {};
        player.data.monitorStartTime = Date.now();

        this.client.logger?.log(`[VoiceHealth] Monitoring started for ${player.guildId}`, 'debug');
    }

    stopMonitoring(guildId) {
        const interval = this.healthChecks.get(guildId);
        if (interval) {
            clearInterval(interval);
            this.healthChecks.delete(guildId);
            this.client.logger?.log(`[VoiceHealth] Monitoring stopped for ${guildId}`, 'debug');
        }
    }

    async performHealthCheck(player) {
        try {
            const guild = this.client.guilds.cache.get(player.guildId);
            if (!guild) return this.stopMonitoring(player.guildId);

            const botMember = guild.members.me;

            // 1. Check if bot was kicked but 24/7 is enabled
            if (!botMember?.voice?.channelId) {
                const twoFourSeven = this.client.db.get('247', player.guildId, { enabled: false });
                if (twoFourSeven.enabled && twoFourSeven.voiceId) {
                    this.client.logger?.log(`[VoiceHealth] 24/7 Recovery: Reconnecting in ${player.guildId}`, 'warn');
                    try {
                        await player.setVoiceChannel(twoFourSeven.voiceId);
                        await player.connect();
                        return;
                    } catch (e) {
                        this.client.logger?.log(`[VoiceHealth] 24/7 Recovery Failed: ${e.message}`, 'error');
                    }
                }
                return this.stopMonitoring(player.guildId);
            }

            // 2. Update Voice Status (VC Text)
            if (player.isPlaying && player.currentTrack) {
                await this.updateVoiceStatus(player);
            } else {
                await this.clearVoiceStatus(player.voiceChannel);
            }

            // 3. Stall Detection
            if (player.isPlaying && !player.isPaused) {
                const currentPos = player.position || 0;
                const lastPos = player.data.lastPosition;
                const lastUpdate = player.data.lastPositionUpdate || Date.now();

                if (lastPos !== undefined && lastPos === currentPos && currentPos > 0) {
                    const stalledDuration = Date.now() - lastUpdate;
                    if (stalledDuration > 30000) { // 30 seconds stalled
                        this.client.logger?.log(`[VoiceHealth] Stall Detected in ${player.guildId}. Refreshing...`, 'warn');
                        await player.connect(); // Force gateway reconnect
                        player.data.lastPositionUpdate = Date.now();
                    }
                } else {
                    player.data.lastPosition = currentPos;
                    player.data.lastPositionUpdate = Date.now();
                }
            }

        } catch (error) {
            this.client.logger?.log(`[VoiceHealth] Error in ${player.guildId}: ${error.message}`, 'error');
        }
    }

    async updateVoiceStatus(player, forcePaused = null) {
        if (!player || !player.voiceChannel) return;
        try {
            const track = player.currentTrack;
            if (!track) return await this.clearVoiceStatus(player.voiceChannel);

            let status = '';
            const isPaused = forcePaused !== null ? forcePaused : player.isPaused;
            if (isPaused) {
                const cleanTitle = track.info.title.length > 30 ? track.info.title.substring(0, 27) + "..." : track.info.title;
                status = `<:blue_pause:1562334046082826312> Paused: ${cleanTitle}`;
            } else {
                const cleanTitle = track.info.title.length > 30 ? track.info.title.substring(0, 27) + "..." : track.info.title;
                status = `<a:musicVibes:1562334130933596190> Now Playing: ${cleanTitle}`;
            }

            await this.client.rest.put(`/channels/${player.voiceChannel}/voice-status`, {
                body: { status: status }
            }).catch(() => { });
        } catch (e) { }
    }

    async clearVoiceStatus(voiceChannelId) {
        if (!voiceChannelId) return;
        try {
            await this.client.rest.put(`/channels/${voiceChannelId}/voice-status`, {
                body: { status: "" }
            }).catch(() => { });
        } catch (e) { }
    }
}

module.exports = VoiceHealthMonitor;
