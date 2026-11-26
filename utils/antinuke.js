const db = require('./database');

const AntiNuke = {
    getSettings(guildId) {
        const defaultSettings = {
            enabled: false,
            panic: false,
            punishment: 'ban',
            whitelist: [],
            whitelists: {},
            extraowners: [],
            logChannel: null,
            recovery: true,
            protections: {
                anti_ban: true, anti_unban: true, anti_kick: true,
                anti_bot: true, channel_protection: true, role_protection: true,
                member_update: true, emoji_sticker: true, guild_settings: true,
                webhook_security: true, automod_protection: true, guild_events: true,
                thread_protection: true, invite_protection: true, everyone_ping: true,
                member_prune: true
            }
        };

        return db.get('antinuke', guildId, defaultSettings);
    },

    saveSettings(guildId, settings) {
        db.set('antinuke', guildId, settings);
    },

    deleteSettings(guildId) {
        db.delete('antinuke', guildId);
    },

    getWhitelistUser(guildId, userId) {
        const settings = this.getSettings(guildId);
        if (settings.whitelists && settings.whitelists[userId]) return settings.whitelists[userId];
        if (settings.whitelist && settings.whitelist.includes(userId)) {
            const perms = {};
            Object.keys(settings.protections).forEach(k => perms[k] = true);
            return perms;
        }
        return null;
    },

    saveWhitelistUser(guildId, userId, perms) {
        const settings = this.getSettings(guildId);
        if (!settings.whitelists) settings.whitelists = {};
        settings.whitelists[userId] = perms;
        this.saveSettings(guildId, settings);
    },

    isSecurityUser(guild, userId) {
        if (db.isDeveloper(userId)) return true;
        if (!guild) return false;
        const settings = this.getSettings(guild.id);
        if (userId === guild.ownerId) return true;
        if (settings.extraowners && settings.extraowners.includes(userId)) return true;
        return false;
    },

    isWhitelisted(guild, userId, check = null) {
        if (this.isSecurityUser(guild, userId)) return true;
        if (!guild) return false;
        const perms = this.getWhitelistUser(guild.id, userId);
        if (!perms) return false;
        if (check && perms[check] === false) return false;
        return true;
    },

    /**
     * DYNAMIC SECURITY AUTHORIZATION (High-Fidelity Port)
     * - If Antinuke is ON: Strict Whitelist Only.
     * - If Antinuke is OFF: Standard Administrator/Owner bypass.
     */
    canManage(interaction, check = null) {
        const settings = this.getSettings(interaction.guild.id);
        const isWhitelisted = this.isWhitelisted(interaction.guild, interaction.user.id, check);
        const isAdmin = interaction.member.permissions.has('Administrator') || interaction.user.id === interaction.guild.ownerId;

        if (settings.enabled) return isWhitelisted;
        return isAdmin;
    },

    async punish(guild, userId, reason) {
        try {
            const settings = this.getSettings(guild.id);
            const fullReason = `[The Blueshot Antinuke] ${reason}`;
            if (userId === process.env.OWNER_ID) return;

            // 1. FAST PATH: BAN (Doesn't need member fetch)
            if (settings.punishment === 'ban') {
                await guild.members.ban(userId, { reason: fullReason }).catch(() => { });
            } else {
                // 2. SLOW PATH: KICK/STRIP (Needs member fetch)
                const member = await guild.members.fetch(userId).catch(() => null);
                if (member && member.manageable) {
                    if (settings.punishment === 'kick') {
                        await member.kick(fullReason).catch(() => { });
                    } else if (settings.punishment === 'strip') {
                        await member.roles.set([], fullReason).catch(() => { });
                    }
                }
            }

            // 3. BACKGROUND TASK: DM (Do not 'await' to keep it fast)
            (async () => {
                try {
                    const { sendModDM } = require('./modLogger');
                    const targetUser = await guild.client.users.fetch(userId).catch(() => null);
                    if (targetUser) await sendModDM(targetUser, guild, `Antinuke: ${settings.punishment.toUpperCase()}`, reason);
                } catch (dmErr) { }
            })();

        } catch (e) {
            console.error('[ANTINUKE PUNISH ERROR]', e);
        }
    },

    replaceVars(text, data = {}) {
        if (!text || typeof text !== 'string') return text;
        const vars = {
            '{executor}': data.executorId ? `<@${data.executorId}>` : 'Unknown',
            '{executor_name}': data.executorName || 'Unknown',
            '{executor_id}': data.executorId || 'Unknown',
            '{action}': data.action || 'Unknown Action',
            '{target}': data.targetId ? `<@${data.targetId}>` : data.target || 'N/A',
            '{reason}': data.reason || 'No reason provided',
            '{guild}': data.guildName || 'Unknown Server',
            '{server}': data.guildName || 'Unknown Server',
        };

        let res = text;
        for (const [key, value] of Object.entries(vars)) {
            const regex = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
            res = res.replace(regex, value);
        }
        return res;
    },

    async log(guild, content, username = 'The Blueshot', data = {}) {
        try {
            const settings = this.getSettings(guild.id);
            const logging = db.get('logging', guild.id, { security: null });
            const channelId = logging.security || settings.logChannel;

            // Format content with variables
            const finalContent = this.replaceVars(content, { 
                ...data, 
                guildName: guild.name 
            });

            // --- SAVE TO DB FOR DASHBOARD ---
            await db.logAction(guild.id, username, finalContent);

            if (!channelId) return;
            const channel = guild.channels.cache.get(channelId);
            if (channel) {
                const { ContainerBuilder, TextDisplayBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
                const embed = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### 🛡️ The Blueshot | Security Alert`),
                        new TextDisplayBuilder().setContent(`**Server:** ${guild.name}\n**Time:** <t:${Math.floor(Date.now() / 1000)}:f>`)
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(finalContent)
                    );
                await channel.send({
                    components: [embed],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).catch(() => { });
            }
        } catch (e) {
            console.error('[ANTINUKE LOG ERROR]', e);
        }
    }
};

module.exports = AntiNuke;
