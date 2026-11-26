const { Events } = require('discord.js');
const logger = require('../utils/logger');

module.exports = {
    name: Events.VoiceStateUpdate,
    /**
     * @param {import('discord.js').VoiceState} oldState
     * @param {import('discord.js').VoiceState} newState
     */
    async execute(oldState, newState) {
        const { client, guild } = newState;
        const member = newState.member || oldState.member;

        async function checkAndRevertSource(channelId) {
            const player = client.poru?.players.get(guild.id);
            if (player && player.voiceChannel === channelId && player.data && player.data.activeSource) {
                const Premium = require('../utils/premium');
                const isGuildPremium = Premium.isPremiumGuild(guild.id);
                const guildSource = client.db.get('guild_sources', guild.id, 'ytsearch');
                
                const vc = guild.channels.cache.get(channelId);
                if (vc) {
                    const premiumUsersLeft = vc.members.filter(m => !m.user.bot && (Premium.isPremiumUser(m.id) || (client.db.isDeveloper ? client.db.isDeveloper(m.id) : m.id === process.env.OWNER_ID)));
                    
                    if (premiumUsersLeft.size === 0) {
                        player.data.activeSource = isGuildPremium ? guildSource : 'ytsearch';
                    }
                }
            }
        }

        // ── BOT INTERNAL HANDLING ───────────────────────────────────────────
        if (newState.id === client.user.id) {
            if (!oldState.channelId && newState.channelId) {
                console.log(`[VOICE] Joined channel: ${newState.channel?.name} (Guild: ${guild.name})`);
            } else if (oldState.channelId && !newState.channelId) {
                console.warn(`[VOICE] 🔌 Disconnected from voice in ${guild.name}`);
                const player = client.poru?.players.get(guild.id);
                if (player) { console.log(`[VOICE] Cleaning up player for ${guild.name}.`); player.destroy(); }
            } else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
                console.log(`[VOICE] 🚚 Moved from ${oldState.channel?.name} to ${newState.channel?.name} in ${guild.name}`);
                const player = client.poru?.players.get(guild.id);
                if (player) player.voiceChannel = newState.channelId;
            }
            return; // Don't log bot's own movements
        }

        if (!member || member.user.bot) return; // Ignore other bots

        const userStr = `**User:** <@${member.id}> (\`${member.user.tag}\`)\n**ID:** \`${member.id}\``;

        // ── JOINED VC ───────────────────────────────────────────────────────
        if (!oldState.channelId && newState.channelId) {
            await logger.log(guild, 'voice', '🔊 Joined Voice Channel',
                `${userStr}\n**Channel:** ${newState.channel?.name ?? 'Unknown'} (\`${newState.channelId}\`)`
            );
        }

        // ── LEFT VC ─────────────────────────────────────────────────────────
        else if (oldState.channelId && !newState.channelId) {
            await logger.log(guild, 'voice', '🔇 Left Voice Channel',
                `${userStr}\n**Channel:** ${oldState.channel?.name ?? 'Unknown'} (\`${oldState.channelId}\`)`
            );
            checkAndRevertSource(oldState.channelId);
        }

        // ── MOVED VC ────────────────────────────────────────────────────────
        else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
            await logger.log(guild, 'voice', '🔀 Moved Voice Channel',
                `${userStr}\n` +
                `**From:** ${oldState.channel?.name ?? 'Unknown'}\n` +
                `**To:** ${newState.channel?.name ?? 'Unknown'}`
            );
            checkAndRevertSource(oldState.channelId);
        }

        // ── SERVER MUTE / UNMUTE ────────────────────────────────────────────
        if (oldState.serverMute !== newState.serverMute) {
            const action = newState.serverMute ? '🔴 Server Muted' : '🟢 Server Unmuted';
            await logger.log(guild, 'voice', action,
                `${userStr}\n**Channel:** ${newState.channel?.name ?? 'Unknown'}`
            );
        }

        // ── SERVER DEAFEN / UNDEAFEN ────────────────────────────────────────
        if (oldState.serverDeaf !== newState.serverDeaf) {
            const action = newState.serverDeaf ? '🔴 Server Deafened' : '🟢 Server Undeafened';
            await logger.log(guild, 'voice', action,
                `${userStr}\n**Channel:** ${newState.channel?.name ?? 'Unknown'}`
            );
        }
    },
};
