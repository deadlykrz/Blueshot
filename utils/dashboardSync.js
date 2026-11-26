const mongoose = require('mongoose');
const db = require('./database');

// Music Command Schema for Dashboard Sync
const MusicCommandSchema = new mongoose.Schema({
    guildId: { type: String, required: true },
    command: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now }
});

const MusicCommand = mongoose.models.MusicCommand || mongoose.model('MusicCommand', MusicCommandSchema);

class DashboardSync {
    constructor(client) {
        this.client = client;
        this.syncInterval = null;
        this.isPolling = false;
        this.setupListeners();
        this.startCommandPolling();
        this.startPeriodicSync();
    }

    startPeriodicSync() {
        setInterval(() => {
            for (const player of this.client.poru.players.values()) {
                this.syncPlayer(player);
            }
        }, 1000); // Sync all active players every 1 second
    }

    async startCommandPolling() {
        console.log('[DashboardSync] Starting sequential command polling...');

        while (true) {
            if (this.isPolling) {
                await new Promise(r => setTimeout(r, 1000));
                continue;
            }

            this.isPolling = true;
            try {
                const myGuilds = Array.from(this.client.guilds.cache.keys());
                if (myGuilds.length > 0) {
                    const commands = await MusicCommand.find({ guildId: { $in: myGuilds } }).sort({ timestamp: 1 }).limit(5);

                    for (const doc of commands) {
                    try {
                        // this.client.logger.log(`[DashboardSync] Executing: ${doc.command} (${doc.guildId})`, 'info');
                        await this.handleCommand({
                            guildId: doc.guildId,
                            command: doc.command,
                            data: doc.data
                        });
                    } catch (cmdErr) {
                        console.error(`[DashboardSync] Command Execution Error: ${cmdErr.message}`);
                    } finally {
                        await MusicCommand.deleteOne({ _id: doc._id });
                    }
                }
                }
            } catch (err) {
                // Ignore DB errors
            }
            this.isPolling = false;
            await new Promise(r => setTimeout(r, 500)); // Wait 500ms between batches
        }
    }

    setupListeners() {
        this.client.poru.on('trackStart', (player) => this.syncPlayer(player));
        this.client.poru.on('trackEnd', (player) => this.syncPlayer(player));
        this.client.poru.on('playerPause', (player) => this.syncPlayer(player));
        this.client.poru.on('playerResume', (player) => this.syncPlayer(player));
        this.client.poru.on('playerDestroy', (player) => this.clearState(player.guildId));
    }

    async handleCommand(doc) {
        const { guildId, command, data } = doc;
        const player = this.client.poru.players.get(guildId);

        // this.client.logger.log(`Handling Dashboard Command: ${command} for ${guildId}`, 'info');

        if (!player && command !== 'play') return;

        try {
            switch (command) {
                case 'play':
                    if (data.query) {
                        let activePlayer = player;

                        if (!activePlayer) {
                            const voiceChannelId = data.voiceChannelId ? String(data.voiceChannelId) : null;
                            const textChannelId = data.textChannelId ? String(data.textChannelId) : '0';

                            if (voiceChannelId && voiceChannelId !== 'undefined') {
                                activePlayer = this.client.poru.createConnection({
                                    guildId: String(guildId),
                                    voiceChannel: voiceChannelId,
                                    textChannel: textChannelId,
                                    selfDeaf: true
                                });
                                
                                const preferredNode = db.get('guild_nodes', String(guildId), {}).preferredNode;
                                if (preferredNode && activePlayer.node && activePlayer.node.name !== preferredNode) {
                                    try {
                                        await activePlayer.moveNode(preferredNode);
                                    } catch (e) {
                                        console.error('[DashboardSync] Failed to move player to preferred node:', e.message);
                                    }
                                }
                            } else {
                                throw new Error('No voice channel selected.');
                            }
                        }

                        if (activePlayer) {
                            const isUrl = data.query.startsWith('http');
                            const res = await this.client.poru.resolve({
                                query: data.query,
                                source: isUrl ? undefined : 'ytmsearch',
                                requester: { username: 'Dashboard', id: '0' }
                            });

                            // this.client.logger.log(`[DashboardSync] Resolved ${data.query} as ${res?.loadType}`, 'debug');

                            if (res && typeof res === 'object' && (res.loadType === 'playlist' || res.loadType === 'track' || res.loadType === 'search' || res.loadType === 'TRACK_LOADED' || res.loadType === 'SEARCH_RESULT' || res.loadType === 'PLAYLIST_LOADED')) {
                                if (res.loadType === 'playlist' || res.loadType === 'PLAYLIST_LOADED') {
                                    for (const track of res.tracks) {
                                        track.info.requester = { username: 'Dashboard', id: '0' };
                                        activePlayer.queue.add(track);
                                    }
                                } else {
                                    const track = res.tracks[0];
                                    if (track) {
                                        track.info.requester = { username: 'Dashboard', id: '0' };
                                        activePlayer.queue.add(track);
                                    }
                                }

                                // Aggressive play check: if not playing anything, start now
                                // this.client.logger.log(`[DashboardSync] Player State - isPlaying: ${activePlayer.isPlaying}, isPaused: ${activePlayer.isPaused}, queue: ${activePlayer.queue.length}`, 'debug');

                                if (!activePlayer.isPlaying && !activePlayer.isPaused) {
                                    // this.client.logger.log(`[DashboardSync] Starting playback for ${guildId}`, 'debug');
                                    activePlayer.play();
                                }

                                this.syncPlayer(activePlayer);
                            }
                        }
                    }
                    break;
                case 'pause':
                    if (player) player.pause(true);
                    break;
                case 'resume':
                    if (player) player.pause(false);
                    break;
                case 'skip':
                    if (player) player.skip();
                    break;
                case 'previous':
                    if (player && player.data.history && player.data.history.length > 1) {
                        const previousTrack = player.data.history[1]; // [0] is current, [1] is previous
                        if (previousTrack) {
                            // Resolve the URI again to get a playable track object
                            const res = await this.client.poru.resolve({
                                query: previousTrack.uri,
                                requester: { username: 'Dashboard', id: '0' }
                            });
                            if (res && res.tracks && res.tracks.length > 0) {
                                player.queue.unshift(res.tracks[0]);
                                player.skip();
                            }
                        }
                    }
                    break;
                case 'stop':
                    if (player) player.destroy();
                    break;
                case 'volume':
                    if (player && data.volume !== undefined) player.setVolume(data.volume);
                    break;
                case 'shuffle':
                    if (player) player.queue.shuffle();
                    break;
                case 'loop':
                    if (player && data.mode) player.setLoop(data.mode.toUpperCase());
                    break;
                case 'seek':
                    if (player && data.position !== undefined) player.seek(data.position);
                    break;
                case 'autoplay':
                    if (data.enabled !== undefined) {
                        // Persist to guild settings so it survives reboots/player destruction
                        await db.set('music_settings', guildId, { autoplay: data.enabled });

                        if (player) {
                            player.data.autoplayEnabled = data.enabled;
                            this.syncPlayer(player);
                        } else {
                            // Update music_state anyway so the dashboard UI updates
                            const currentState = await db.get('music_state', guildId, {});
                            await db.set('music_state', guildId, { ...currentState, autoplay: data.enabled, updatedAt: Date.now() });
                        }
                    }
                    break;
                case 'clear':
                    if (player) {
                        player.queue.clear();
                        this.syncPlayer(player);
                    }
                    break;
                case 'remove':
                    if (player && data.index !== undefined) {
                        player.queue.remove(data.index);
                        this.syncPlayer(player);
                    }
                    break;
            }
        } catch (err) {
            console.error(`[DashboardSync] Error handling dashboard command ${command}: ${err.message}`);
        }
    }

    async clearState(guildId) {
        try {
            const settings = await db.get('music_settings', guildId, { autoplay: false });
            await db.set('music_state', guildId, {
                playing: false,
                paused: false,
                currentTrack: null,
                queue: [],
                volume: 100,
                loop: 'none',
                position: 0,
                autoplay: settings.autoplay,
                voiceChannelId: null,
                updatedAt: Date.now()
            });
        } catch (err) {
            console.error(`Failed to clear music state for ${guildId}:`, err);
        }
    }

    async syncPlayer(player) {
        const state = {
            playing: player.isPlaying || (player.currentTrack && !player.isPaused),
            paused: player.isPaused,
            volume: player.volume,
            loop: (player.loop || 'none').toLowerCase(),
            autoplay: !!player.data.autoplayEnabled,
            position: player.position,
            currentTrack: player.currentTrack ? {
                title: player.currentTrack.info.title,
                author: player.currentTrack.info.author,
                uri: player.currentTrack.info.uri,
                length: player.currentTrack.info.length,
                thumbnail: player.currentTrack.info.image || player.currentTrack.info.artworkUrl || player.currentTrack.info.thumbnail,
                requester: player.currentTrack.info.requester
            } : null,
            queue: player.queue.map(track => ({
                title: track.info.title,
                author: track.info.author,
                uri: track.info.uri,
                length: track.info.length,
                thumbnail: track.info.image || track.info.artworkUrl || track.info.thumbnail
            })),
            voiceChannelId: player.voiceChannel,
            updatedAt: Date.now()
        };

        try {
            await db.set('music_state', player.guildId, state);
        } catch (err) {
            console.error(`Failed to sync music state for ${player.guildId}:`, err);
        }
    }
}

module.exports = DashboardSync;
