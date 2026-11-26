const { Events } = require('discord.js');
const AutoRole = require('../utils/autorole');
const WelcomerUI = require('../utils/welcomerUI');
const logger = require('../utils/logger');

module.exports = {
    name: Events.GuildMemberAdd,
    async execute(member) {
        const db = require('../utils/database');

        // Update user count in presence immediately
        if (member.client.refreshPresenceUserCount) member.client.refreshPresenceUserCount();

        // ── MEMBER LOG ──────────────────────────────────────────────────────
        const accountAge = Math.floor(member.user.createdTimestamp / 1000);
        const isNew = Date.now() - member.user.createdTimestamp < 7 * 24 * 60 * 60 * 1000;

        await logger.log(
            member.guild,
            'member',
            '📥 Member Joined',
            `**User:** <@${member.id}> (\`${member.user.tag}\`)\n` +
            `**ID:** \`${member.id}\`\n` +
            `**Account Created:** <t:${accountAge}:R>\n` +
            `**Member Count:** \`${member.guild.memberCount}\`` +
            (isNew ? '\n\n⚠️ **New account (< 7 days old)**' : '')
        );

        // --- AUTONICK SYSTEM ---
        const autonickTemplate = db.get('autonick', member.guild.id, null);
        if (typeof autonickTemplate === 'string') {
            const hasPerm = member.guild.members.me.permissions.has('ManageNicknames');
            if (hasPerm) {
                const nick = autonickTemplate
                    .replace(/{user}/g, member.user.displayName || member.user.username)
                    .replace(/{user\.tag}/g, member.user.tag)
                    .replace(/{user\.name}/g, member.user.username)
                    .replace(/{user\.id}/g, member.user.id)
                    .replace(/{server}/g, member.guild.name)
                    .replace(/{server\.name}/g, member.guild.name);
                setTimeout(async () => {
                    await member.setNickname(nick.substring(0, 32)).catch(() => { });
                }, 2000);
            }
        }

        // --- AUTOROLE SYSTEM ---
        const autoRoleSettings = AutoRole.getSettings(member.guild.id);
        if (autoRoleSettings.enabled) {
            const rolesToAdd = [];
            if (autoRoleSettings.roles.all?.length > 0) rolesToAdd.push(...autoRoleSettings.roles.all);
            if (member.user.bot) {
                if (autoRoleSettings.roles.bots?.length > 0) rolesToAdd.push(...autoRoleSettings.roles.bots);
            } else {
                if (autoRoleSettings.roles.humans?.length > 0) rolesToAdd.push(...autoRoleSettings.roles.humans);
            }
            const validRoles = rolesToAdd.filter(id => {
                const role = member.guild.roles.cache.get(id);
                return role && role.position < member.guild.members.me.roles.highest.position;
            });
            if (validRoles.length > 0) await member.roles.add(validRoles).catch(() => { });
        }

        // --- INVITE TRACKER SYSTEM ---
        const InviteTracker = require('../utils/inviteTracker');
        const logSettings = db.get('invite-logs', member.guild.id, { joinChannel: null });

        let inviter = null;
        let codeUsed = 'Unknown';
        let totalInvites = 0;

        if (member.user.bot) {
            try {
                const { AuditLogEvent } = require('discord.js');
                const logs = await member.guild.fetchAuditLogs({ type: AuditLogEvent.BotAdd, limit: 1 });
                const entry = logs.entries.first();
                if (entry && entry.target.id === member.id) {
                    inviter = entry.executor;
                }
            } catch (e) { }
        } else {
            const inviteData = await InviteTracker.findInviter(member);
            if (inviteData && inviteData.inviter) {
                inviter = inviteData.inviter;
                codeUsed = inviteData.code || 'Unknown';
                await InviteTracker.addInvite(member.guild.id, inviter.id, member.id, codeUsed);
                const stats = InviteTracker.getStats(member.guild.id, inviter.id);
                totalInvites = stats.total + (stats.bonus || 0) - (stats.fake || 0) - (stats.leave || 0);
            }
        }

        if (logSettings.joinChannel) {
            const logChan = member.guild.channels.cache.get(logSettings.joinChannel);
            if (logChan) {
                const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, MessageFlags } = require('discord.js');
                const embed = new ContainerBuilder().setAccentColor(0x57F287); // Green for join
                const section = new SectionBuilder().setThumbnailAccessory(new ThumbnailBuilder().setURL(member.user.displayAvatarURL({ size: 256, extension: 'png' })));

                section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`### 📥 Member Joined`));

                if (member.user.bot) {
                    section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@${member.id}> (\`${member.user.tag}\`) joined using OAuth flow.`));
                    if (inviter) {
                        section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Authorized by:** <@${inviter.id}> (\`${inviter.tag}\`)`));
                    } else {
                        section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Authorized by:** \`Unknown\``));
                    }
                } else if (inviter) {
                    section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@${member.id}> (\`${member.user.tag}\`) was invited by <@${inviter.id}> (\`${inviter.tag}\`)`));
                    section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`**Invite Code:** \`${codeUsed}\` • **Total Invites:** \`${totalInvites}\``));
                } else {
                    section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@${member.id}> (\`${member.user.tag}\`) joined the server.`));
                    section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`*I couldn't track who invited them (possibly a vanity URL or direct join).*`));
                }

                embed.addSectionComponents(section);
                embed.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Member #${member.guild.memberCount} • ID: ${member.id}`));

                await logChan.send({ components: [embed], flags: MessageFlags.IsComponentsV2, allowedMentions: { users: [] } }).catch(() => { });
            }
        }

        // --- WELCOMER SYSTEM ---
        let welcomerSettings = db.get('welcomer', member.guild.id);
        if (!welcomerSettings) welcomerSettings = {};

        if (welcomerSettings) {
            if (welcomerSettings.enabled && welcomerSettings.channelId) {
                try {
                    const channel = member.guild.channels.cache.get(welcomerSettings.channelId) || await member.guild.channels.fetch(welcomerSettings.channelId).catch(() => null);
                    if (channel) {
                        const payload = WelcomerUI.buildMessage(member, member.guild, {
                            type: welcomerSettings.type || 'SIMPLE',
                            data: { message: welcomerSettings.message, ...welcomerSettings.embed }
                        });
                        if (welcomerSettings.pingRole) {
                            const ping = `<@&${welcomerSettings.pingRole}>`;
                            payload.content = payload.content ? `${ping}\n${payload.content}` : ping;
                        }
                        const msg = await channel.send(payload).catch(err => console.error(`[WELCOMER] Failed to send simple message:`, err.message));
                        if (msg && welcomerSettings.autodelete && welcomerSettings.autodelete !== 'Off') {
                            const delay = WelcomerUI.parseDuration(welcomerSettings.autodelete);
                            if (delay) setTimeout(() => msg.delete().catch(() => { }), delay);
                        }
                    }
                } catch (e) { console.error(`[WELCOMER] Simple Error:`, e.message); }
            }

            if (welcomerSettings.slots && Object.keys(welcomerSettings.slots).length > 0) {
                let pingSent = false;
                const pingRole = welcomerSettings.pingRole ? `<@&${welcomerSettings.pingRole}>` : null;
                for (const [id, slot] of Object.entries(welcomerSettings.slots)) {
                    try {
                        if (slot.enabled && slot.channelId && slot.type !== 'None') {
                            const channel = member.guild.channels.cache.get(slot.channelId) || await member.guild.channels.fetch(slot.channelId).catch(() => null);
                            if (channel) {
                                const payload = WelcomerUI.buildMessage(member, member.guild, slot);
                                if (pingRole && !pingSent) payload.content = payload.content ? `${pingRole}\n${payload.content}` : pingRole;
                                const msg = await channel.send(payload).catch(err => { console.error(`[WELCOMER] Slot ${id} Send Error:`, err.message); return null; });
                                if (msg) {
                                    if (pingRole) pingSent = true;
                                    if (slot.autodelete && slot.autodelete !== 'Off') {
                                        const delay = WelcomerUI.parseDuration(slot.autodelete);
                                        if (delay) setTimeout(() => msg.delete().catch(() => { }), delay);
                                    }
                                }
                                if (slot.autoRoles) {
                                    const rolesToAdd = [];
                                    const roleConfig = slot.autoRoles;
                                    if (Array.isArray(roleConfig)) { rolesToAdd.push(...roleConfig); }
                                    else {
                                        if (roleConfig.all) rolesToAdd.push(...roleConfig.all);
                                        if (member.user.bot) { if (roleConfig.bots) rolesToAdd.push(...roleConfig.bots); }
                                        else { if (roleConfig.humans) rolesToAdd.push(...roleConfig.humans); }
                                    }
                                    const validRoles = rolesToAdd.filter(roleId => {
                                        const r = member.guild.roles.cache.get(roleId);
                                        return r && r.position < member.guild.members.me.roles.highest.position;
                                    });
                                    if (validRoles.length > 0) await member.roles.add(validRoles).catch(err => console.error(`[WELCOMER] Role Error:`, err.message));
                                }
                            }
                        }
                    } catch (e) { console.error(`[WELCOMER] Slot ${id} Processing Error:`, e.message); }
                }
            }

            const dmSettings = welcomerSettings.dm || {
                enabled: true,
                type: 'EMBED',
                data: {
                    description: "Welcome to the **Server**! 🎉\nWe are soo happy to have you joining our community! ✨\nEnjoy your stay, and we can't wait to get to know you! 😊",
                    color: "#240af0"
                }
            };
            if (dmSettings.enabled) {
                try {
                    const dmPayload = WelcomerUI.buildMessage(member, member.guild, dmSettings);
                    await member.send(dmPayload).catch(() => { });
                } catch (e) { }
            }
        }
    }
};
