/**
 * VIORA Server Logging System — Central Logger Utility
 * Sends CV2-formatted log entries to the correct configured channel.
 *
 * Log Types:
 *   'server'   → server-logs   (guild updates, invites, emojis)
 *   'mod'      → mod-logs      (ban, kick, warn, timeout)
 *   'member'   → member-logs   (join, leave, nick, boost)
 *   'message'  → message-logs  (delete, edit)
 *   'voice'    → voice-logs    (VC join/leave/move/mute/deafen)
 *   'role'     → role-logs     (role CRUD, member role update)
 *   'channel'  → channel-logs  (channel CRUD)
 */

const { ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize, MessageFlags } = require('discord.js');
const db = require('./database');

// Accent colours per log type
const COLORS = {
    server:  0x5865F2, // Blurple
    mod:     0xED4245, // Red
    member:  0x57F287, // Green
    message: 0xFEE75C, // Yellow
    voice:   0x5DB8FF, // Sky blue
    role:    0xEB459E, // Pink
    channel: 0xFF6B2B, // Orange
};

/**
 * Send a CV2 log to the appropriate channel.
 *
 * @param {import('discord.js').Guild} guild
 * @param {'server'|'mod'|'member'|'message'|'voice'|'role'|'channel'} type
 * @param {string} title   - Bold header line e.g. "📥 Member Joined"
 * @param {string} body    - Markdown body text
 * @param {string} [footer] - Optional small footer text (timestamp shown by default)
 */
async function log(guild, type, title, body, footer = null) {
    try {
        const settings = db.get('server_logging', guild.id, {});
        const channelId = settings[type];
        if (!channelId) return;

        const channel = guild.channels.cache.get(channelId);
        if (!channel) return;

        const ts = `<t:${Math.floor(Date.now() / 1000)}:F>`;
        const footerLine = footer ? `${footer} • ${ts}` : ts;

        const container = new ContainerBuilder()
            .setAccentColor(COLORS[type] ?? 0x5865F2)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**${title}**`)
            )
            .addSeparatorComponents(
                new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(body)
            )
            .addSeparatorComponents(
                new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# ${footerLine}`)
            );

        await channel.send({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }, // Never ping anyone in log messages
        });
    } catch (err) {
        // Never let logging crash the bot
        console.error(`[LOGGER] Failed to send ${type} log in ${guild.id}:`, err.message);
    }
}

/**
 * Legacy compat — dev channel logging.
 * Logs errors/usage to console. Can be wired to a real channel later.
 */
async function logToDevChannel(client, type, data) {
    try {
        const globalSettings = require('./database').get('logging', 'global', { dev: null });
        if (!globalSettings.dev) return;

        const channel = client.channels.cache.get(globalSettings.dev);
        if (!channel) return;

        if (type === 'error' && data.error) {
            const container = new ContainerBuilder()
                .setAccentColor(0xED4245)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(
                        `**[ERROR] ${data.commandName || 'Unknown'}** in \`${data.guildName}\` (${data.guildId})\n` +
                        `**User:** ${data.userTag} (${data.userId})\n` +
                        `**Error:** \`${data.error?.message?.slice(0, 300) ?? 'Unknown'}\``
                    )
                );
            await channel.send({ components: [container], flags: require('discord.js').MessageFlags.IsComponentsV2 }).catch(() => {});
        }
    } catch { /* never crash the bot */ }
}

/** Legacy compat — command usage tracker + node logger stub. */
const Logger = {
    trackCommand(client, guildId, username, commandName) {
        const db = require('./database');
        const stats = db.get('global', 'stats', {});
        
        if (!stats.commandUsage) {
            stats.commandUsage = { total: 0, daily: {} };
        }
        
        // Increment global total
        stats.commandUsage.total = (stats.commandUsage.total || 0) + 1;
        
        // Increment daily total
        const today = new Date().toISOString().split('T')[0];
        if (!stats.commandUsage.daily[today]) {
            stats.commandUsage.daily[today] = 0;
        }
        stats.commandUsage.daily[today] += 1;
        
        // Run as background save to prevent blocking command execution
        db.set('global', 'stats', stats).catch(() => {});
    },
    log(message, level = 'info') {
        const prefix = `[${(level).toUpperCase()}]`;
        if (level === 'error') console.error(prefix, message);
        else if (level === 'warn') console.warn(prefix, message);
        else console.log(prefix, message);
    }
};

module.exports = { log, COLORS, logToDevChannel, Logger };
