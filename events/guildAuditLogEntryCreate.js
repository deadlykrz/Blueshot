const { Events, AuditLogEvent, PermissionsBitField, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');
const logger = require('../utils/logger');

const ProtectedActions = [
    AuditLogEvent.ChannelCreate, AuditLogEvent.ChannelDelete, AuditLogEvent.ChannelUpdate,
    AuditLogEvent.ChannelOverwriteCreate, AuditLogEvent.ChannelOverwriteDelete, AuditLogEvent.ChannelOverwriteUpdate,
    AuditLogEvent.RoleCreate, AuditLogEvent.RoleDelete, AuditLogEvent.RoleUpdate,
    AuditLogEvent.MemberKick, AuditLogEvent.MemberBanAdd, AuditLogEvent.MemberBanRemove,
    AuditLogEvent.MemberUpdate, AuditLogEvent.MemberRoleUpdate,
    AuditLogEvent.WebhookCreate, AuditLogEvent.WebhookDelete, AuditLogEvent.WebhookUpdate,
    AuditLogEvent.GuildUpdate, AuditLogEvent.BotAdd, AuditLogEvent.IntegrationCreate,
    AuditLogEvent.MemberPrune
];

module.exports = {
    name: Events.GuildAuditLogEntryCreate,
    async execute(auditLog, guild) {
        if (!auditLog) return;
        const AntiNuke = require('../utils/antinuke');
        const { action, executorId, targetId, reason, changes } = auditLog;

        // ═══════════════════════════════════════════════════════════════════
        // SECTION 1: SERVER LOGGING (runs for everyone, not blocked by antinuke)
        // ═══════════════════════════════════════════════════════════════════
        await handleServerLogs(auditLog, guild);

        // ═══════════════════════════════════════════════════════════════════
        // SECTION 2: ANTINUKE (only for non-bot, non-whitelisted executors)
        // ═══════════════════════════════════════════════════════════════════
        if (executorId === guild.client.user.id) return;
        if (AntiNuke.isWhitelisted(guild, executorId)) return;

        const settings = AntiNuke.getSettings(guild.id);
        if (!settings.enabled) return;

        if (ProtectedActions.includes(action)) {
            const map = {
                [AuditLogEvent.ChannelCreate]: 'Created Channel',
                [AuditLogEvent.ChannelDelete]: 'Deleted Channel',
                [AuditLogEvent.ChannelUpdate]: 'Updated Channel',
                [AuditLogEvent.ChannelOverwriteCreate]: 'Created Channel Overwrite',
                [AuditLogEvent.ChannelOverwriteDelete]: 'Deleted Channel Overwrite',
                [AuditLogEvent.ChannelOverwriteUpdate]: 'Updated Channel Overwrite',
                [AuditLogEvent.RoleCreate]: 'Created Role',
                [AuditLogEvent.RoleDelete]: 'Deleted Role',
                [AuditLogEvent.RoleUpdate]: 'Updated Role Permissions',
                [AuditLogEvent.MemberKick]: 'Kicked Member',
                [AuditLogEvent.MemberBanAdd]: 'Banned Member',
                [AuditLogEvent.MemberBanRemove]: 'Unbanned Member',
                [AuditLogEvent.MemberUpdate]: 'Updated Member',
                [AuditLogEvent.MemberRoleUpdate]: 'Updated Member Roles',
                [AuditLogEvent.WebhookCreate]: 'Created Webhook',
                [AuditLogEvent.WebhookDelete]: 'Deleted Webhook',
                [AuditLogEvent.WebhookUpdate]: 'Updated Webhook',
                [AuditLogEvent.BotAdd]: 'Invited Bot',
                [AuditLogEvent.IntegrationCreate]: 'Created Integration',
                [AuditLogEvent.GuildUpdate]: 'Updated Server Settings',
                [AuditLogEvent.MemberPrune]: 'Pruned Members'
            };

            const actionName = map[action] || `Unknown (${action})`;
            if (!settings.enabled) return;

            const p = settings.protections;
            let shouldPunish = false;
            let logReason = `Unauthorized ${actionName}`;

            switch (action) {
                case AuditLogEvent.ChannelCreate:
                case AuditLogEvent.ChannelDelete:
                case AuditLogEvent.ChannelUpdate:
                case AuditLogEvent.ChannelOverwriteCreate:
                case AuditLogEvent.ChannelOverwriteDelete:
                case AuditLogEvent.ChannelOverwriteUpdate:
                    if (p.channel_protection) shouldPunish = true;
                    break;
                case AuditLogEvent.RoleCreate:
                case AuditLogEvent.RoleDelete:
                case AuditLogEvent.RoleUpdate:
                    if (p.role_protection) shouldPunish = true;
                    break;
                case AuditLogEvent.MemberKick:
                    if (p.anti_kick) shouldPunish = true;
                    break;
                case AuditLogEvent.MemberBanAdd:
                    if (p.anti_ban) shouldPunish = true;
                    break;
                case AuditLogEvent.MemberBanRemove:
                    if (p.anti_unban) shouldPunish = true;
                    break;
                case AuditLogEvent.MemberUpdate:
                    if (p.member_update) shouldPunish = true;
                    break;
                case AuditLogEvent.MemberRoleUpdate:
                    if (p.member_update || p.role_protection) {
                        const addedRoles = changes.find(c => c.key === '$add');
                        if (addedRoles) {
                            const dangerous = addedRoles.new.some(r => {
                                const role = guild.roles.cache.get(r.id);
                                return role && (role.permissions.has(PermissionsBitField.Flags.Administrator) ||
                                    role.permissions.has(PermissionsBitField.Flags.ManageGuild) ||
                                    role.permissions.has(PermissionsBitField.Flags.BanMembers));
                            });
                            if (dangerous) {
                                shouldPunish = true;
                                logReason = "Unauthorized Dangerous Role Assignment";
                            }
                        }
                    }
                    break;
                case AuditLogEvent.BotAdd:
                    if (p.anti_bot) shouldPunish = true;
                    break;
                case AuditLogEvent.WebhookCreate:
                case AuditLogEvent.WebhookDelete:
                case AuditLogEvent.WebhookUpdate:
                    if (p.webhook_security) shouldPunish = true;
                    break;
                case AuditLogEvent.GuildUpdate:
                    if (p.guild_settings) shouldPunish = true;
                    break;
                case AuditLogEvent.IntegrationCreate:
                    if (p.guild_settings) shouldPunish = true;
                    break;
                case AuditLogEvent.MemberPrune:
                    if (p.member_prune) shouldPunish = true;
                    break;
            }

            if (shouldPunish) {
                if (action === AuditLogEvent.BotAdd) {
                    guild.members.ban(executorId, { reason: `[The Blueshot ANTINUKE] Unauthorized Bot Addition` }).catch(() => { });
                } else {
                    AntiNuke.punish(guild, executorId, logReason);
                }

                AntiNuke.log(guild, `⚠️ **Antinuke Triggered**\n**Executor:** {executor}\n**Action:** {action}\n**Reason:** {reason}`, 'The Blueshot', {
                    executorId: executorId,
                    action: actionName,
                    reason: logReason
                });

                if (action === AuditLogEvent.ChannelCreate && p.channel_protection && targetId) {
                    guild.channels.fetch(targetId).then(chan => {
                        if (chan) chan.delete(`[The Blueshot ANTINUKE] Unauthorized Create`).catch(() => { });
                    }).catch(() => { });
                }

                if (action === AuditLogEvent.RoleCreate && p.role_protection && targetId) {
                    guild.roles.fetch(targetId).then(role => {
                        if (role) role.delete(`[The Blueshot ANTINUKE] Unauthorized Create`).catch(() => { });
                    }).catch(() => { });
                }

                if (action === AuditLogEvent.BotAdd && p.anti_bot && targetId) {
                    guild.members.fetch(targetId).then(bot => {
                        if (bot) bot.ban({ reason: `[The Blueshot ANTINUKE] Unauthorized Bot` }).catch(() => { });
                    }).catch(() => { });
                }

                if (settings.recovery) {
                    const BackupManager = require('../utils/backup');
                    const operations = [];

                    if ((action === AuditLogEvent.ChannelDelete ||
                         action === AuditLogEvent.ChannelOverwriteCreate ||
                         action === AuditLogEvent.ChannelOverwriteDelete ||
                         action === AuditLogEvent.ChannelOverwriteUpdate) && p.channel_protection) {
                        operations.push(BackupManager.restoreSnapshot(guild));
                    }

                    if (action === AuditLogEvent.RoleDelete && p.role_protection) {
                        operations.push(BackupManager.restoreSnapshot(guild));
                    }

                    if (action === AuditLogEvent.MemberBanAdd && (p.anti_ban || p.member_update) && targetId) {
                        operations.push(guild.members.unban(targetId, `[ANTINUKE RESTORE]`).catch(() => { }));
                    }

                    if (action === AuditLogEvent.MemberBanRemove && (p.anti_unban || p.member_update) && targetId) {
                        operations.push(guild.members.ban(targetId, { reason: `[ANTINUKE RESTORE] Re-banning unauthorized unban` }).catch(() => { }));
                    }

                    if (action === AuditLogEvent.MemberRoleUpdate && targetId) {
                        operations.push((async () => {
                            const member = await guild.members.fetch(targetId).catch(() => null);
                            if (!member) return;
                            const addedRoles = changes.find(c => c.key === '$add');
                            if (addedRoles) {
                                for (const r of addedRoles.new) {
                                    await member.roles.remove(r.id, `[ANTINUKE RESTORE]`).catch(() => { });
                                }
                            }
                        })());
                    }

                    if (action === AuditLogEvent.ChannelUpdate && p.channel_protection && targetId) {
                        const chan = await guild.channels.fetch(targetId).catch(() => null);
                        if (chan && changes.length > 0) {
                            const oldData = {};
                            changes.forEach(c => oldData[c.key] = c.old);
                            operations.push(chan.edit(oldData).catch(() => { }));
                        }
                    }

                    if (action === AuditLogEvent.RoleUpdate && p.role_protection && targetId) {
                        const role = await guild.roles.fetch(targetId).catch(() => null);
                        if (role && changes.length > 0) {
                            const oldData = {};
                            changes.forEach(c => oldData[c.key] = c.old);
                            operations.push(role.edit(oldData).catch(() => { }));
                        }
                    }

                    if (action === AuditLogEvent.MemberUpdate && p.member_update && targetId) {
                        const member = await guild.members.fetch(targetId).catch(() => null);
                        if (member) {
                            const nickChange = changes.find(c => c.key === 'nick');
                            if (nickChange) {
                                operations.push(member.setNickname(nickChange.old, "[The Blueshot ANTINUKE] Reverting unauthorized nickname change").catch(() => { }));
                            }
                        }
                    }

                    if (action === AuditLogEvent.GuildUpdate && p.guild_settings) {
                        const updates = {};
                        changes.forEach(c => { updates[c.key] = c.old; });
                        if (Object.keys(updates).length > 0) {
                            operations.push(guild.edit(updates).catch(() => { }));
                        }
                    }

                    if (operations.length > 0) await Promise.all(operations);
                }
            }
        }
    },
};

// ═══════════════════════════════════════════════════════════════════════════
// SERVER LOGGING HANDLER
// ═══════════════════════════════════════════════════════════════════════════
async function handleServerLogs(auditLog, guild) {
    const { action, executorId, targetId, reason, changes, target } = auditLog;

    // Resolve executor display
    const executor = executorId ? `<@${executorId}>` : 'Unknown';
    const targetMention = targetId ? `<@${targetId}>` : (target?.name ?? target?.tag ?? 'Unknown');
    const reasonStr = reason ? `\`${reason}\`` : '*No reason provided*';

    switch (action) {

        // ── MOD LOGS ───────────────────────────────────────────────────────
        case AuditLogEvent.MemberBanAdd:
            await logger.log(guild, 'mod', '🔨 Member Banned',
                `**Moderator:** ${executor}\n**Target:** ${targetMention} (\`${targetId}\`)\n**Reason:** ${reasonStr}`
            );
            break;

        case AuditLogEvent.MemberBanRemove:
            await logger.log(guild, 'mod', '✅ Member Unbanned',
                `**Moderator:** ${executor}\n**Target:** ${targetMention} (\`${targetId}\`)\n**Reason:** ${reasonStr}`
            );
            break;

        case AuditLogEvent.MemberKick:
            await logger.log(guild, 'mod', '👢 Member Kicked',
                `**Moderator:** ${executor}\n**Target:** ${targetMention} (\`${targetId}\`)\n**Reason:** ${reasonStr}`
            );
            break;

        case AuditLogEvent.MemberUpdate: {
            // Detect timeout (communication_disabled_until change)
            const timeoutChange = changes?.find(c => c.key === 'communication_disabled_until');
            if (timeoutChange) {
                if (timeoutChange.new) {
                    const until = `<t:${Math.floor(new Date(timeoutChange.new).getTime() / 1000)}:F>`;
                    await logger.log(guild, 'mod', '⏱️ Member Timed Out',
                        `**Moderator:** ${executor}\n**Target:** ${targetMention} (\`${targetId}\`)\n**Expires:** ${until}\n**Reason:** ${reasonStr}`
                    );
                } else {
                    await logger.log(guild, 'mod', '✅ Timeout Removed',
                        `**Moderator:** ${executor}\n**Target:** ${targetMention} (\`${targetId}\`)\n**Reason:** ${reasonStr}`
                    );
                }
            }
            break;
        }

        case AuditLogEvent.MemberPrune:
            await logger.log(guild, 'mod', '🧹 Members Pruned',
                `**Moderator:** ${executor}\n**Reason:** ${reasonStr}`
            );
            break;

        // ── ROLE LOGS ──────────────────────────────────────────────────────
        case AuditLogEvent.RoleCreate:
            await logger.log(guild, 'role', '✨ Role Created',
                `**Moderator:** ${executor}\n**Role:** ${targetId ? `<@&${targetId}>` : target?.name ?? 'Unknown'} (\`${targetId}\`)`
            );
            break;

        case AuditLogEvent.RoleDelete:
            await logger.log(guild, 'role', '🗑️ Role Deleted',
                `**Moderator:** ${executor}\n**Role Name:** \`${target?.name ?? 'Unknown'}\` (\`${targetId}\`)`
            );
            break;

        case AuditLogEvent.RoleUpdate: {
            const roleChanges = formatChanges(changes);
            if (roleChanges) {
                await logger.log(guild, 'role', '✏️ Role Updated',
                    `**Moderator:** ${executor}\n**Role:** ${targetId ? `<@&${targetId}>` : target?.name ?? 'Unknown'}\n${roleChanges}`
                );
            }
            break;
        }

        // ── CHANNEL LOGS ───────────────────────────────────────────────────
        case AuditLogEvent.ChannelCreate: {
            const isCategory = target?.type === 4; // ChannelType.GuildCategory
            const typeStr = isCategory ? 'Category' : 'Channel';
            await logger.log(guild, 'channel', `✨ ${typeStr} Created`,
                `**Moderator:** ${executor}\n**${typeStr}:** ${isCategory ? `\`${target?.name ?? targetId}\`` : `<#${targetId}>`} (\`${targetId}\`)`
            );
            break;
        }

        case AuditLogEvent.ChannelDelete: {
            const isCategory = target?.type === 4;
            const typeStr = isCategory ? 'Category' : 'Channel';
            await logger.log(guild, 'channel', `🗑️ ${typeStr} Deleted`,
                `**Moderator:** ${executor}\n**${typeStr} Name:** \`${target?.name ?? 'Unknown'}\` (\`${targetId}\`)`
            );
            break;
        }

        case AuditLogEvent.ChannelUpdate: {
            const isCategory = target?.type === 4;
            const typeStr = isCategory ? 'Category' : 'Channel';
            const chanChanges = formatChanges(changes, ['name', 'topic', 'nsfw', 'rate_limit_per_user', 'bitrate']);
            if (chanChanges) {
                await logger.log(guild, 'channel', `✏️ ${typeStr} Updated`,
                    `**Moderator:** ${executor}\n**${typeStr}:** ${isCategory ? `\`${target?.name ?? targetId}\`` : `<#${targetId}>`}\n${chanChanges}`
                );
            }
            break;
        }

        case AuditLogEvent.ChannelOverwriteCreate:
        case AuditLogEvent.ChannelOverwriteDelete:
        case AuditLogEvent.ChannelOverwriteUpdate: {
            const overwriteAction = action === AuditLogEvent.ChannelOverwriteCreate ? 'Created' :
                                    action === AuditLogEvent.ChannelOverwriteDelete ? 'Deleted' : 'Updated';
            await logger.log(guild, 'channel', `🔒 Channel Permissions ${overwriteAction}`,
                `**Moderator:** ${executor}\n**Channel:** <#${targetId}>`
            );
            break;
        }

        // ── SERVER LOGS ────────────────────────────────────────────────────
        case AuditLogEvent.GuildUpdate: {
            const guildChanges = formatChanges(changes, ['name', 'icon', 'banner', 'description', 'verification_level', 'afk_channel_id']);
            if (guildChanges) {
                await logger.log(guild, 'server', '🖥️ Server Updated',
                    `**Moderator:** ${executor}\n${guildChanges}`
                );
            }
            break;
        }

        case AuditLogEvent.WebhookCreate:
            await logger.log(guild, 'server', '🪝 Webhook Created',
                `**Moderator:** ${executor}\n**Webhook:** \`${target?.name ?? 'Unknown'}\``
            );
            break;

        case AuditLogEvent.WebhookDelete:
            await logger.log(guild, 'server', '🗑️ Webhook Deleted',
                `**Moderator:** ${executor}\n**Webhook:** \`${target?.name ?? 'Unknown'}\``
            );
            break;

        case AuditLogEvent.WebhookUpdate:
            await logger.log(guild, 'server', '✏️ Webhook Updated',
                `**Moderator:** ${executor}\n**Webhook:** \`${target?.name ?? 'Unknown'}\``
            );
            break;

        case AuditLogEvent.BotAdd:
            await logger.log(guild, 'server', '🤖 Bot Added',
                `**Added By:** ${executor}\n**Bot:** <@${targetId}> (\`${targetId}\`)`
            );
            break;

        case AuditLogEvent.IntegrationCreate:
            await logger.log(guild, 'server', '🔗 Integration Added',
                `**Added By:** ${executor}\n**Integration:** \`${target?.name ?? 'Unknown'}\``
            );
            break;

        case AuditLogEvent.EmojiCreate:
            await logger.log(guild, 'server', '😊 Emoji Added',
                `**Moderator:** ${executor}\n**Emoji:** \`${target?.name ?? 'Unknown'}\``
            );
            break;

        case AuditLogEvent.EmojiDelete:
            await logger.log(guild, 'server', '🗑️ Emoji Deleted',
                `**Moderator:** ${executor}\n**Emoji:** \`${target?.name ?? 'Unknown'}\``
            );
            break;

        case AuditLogEvent.StickerCreate:
            await logger.log(guild, 'server', '🎨 Sticker Added',
                `**Moderator:** ${executor}\n**Sticker:** \`${target?.name ?? 'Unknown'}\``
            );
            break;

        case AuditLogEvent.StickerDelete:
            await logger.log(guild, 'server', '🗑️ Sticker Deleted',
                `**Moderator:** ${executor}\n**Sticker:** \`${target?.name ?? 'Unknown'}\``
            );
            break;

        case AuditLogEvent.InviteCreate:
            await logger.log(guild, 'server', '🔗 Invite Created',
                `**Created By:** ${executor}\n**Code:** \`${target?.code ?? 'Unknown'}\`\n` +
                `**Channel:** ${target?.channelId ? `<#${target.channelId}>` : 'Unknown'}\n` +
                `**Max Uses:** \`${target?.maxUses || '∞'}\` • **Expires:** ${target?.expiresTimestamp ? `<t:${Math.floor(target.expiresTimestamp / 1000)}:R>` : 'Never'}`
            );
            break;

        case AuditLogEvent.InviteDelete:
            await logger.log(guild, 'server', '❌ Invite Deleted',
                `**Deleted By:** ${executor}\n**Code:** \`${target?.code ?? 'Unknown'}\``
            );
            break;

        default:
            break;
    }
}

/**
 * Formats audit log changes into readable before/after lines.
 * @param {Array} changes
 * @param {string[]} [allowedKeys] - If provided, only include these keys
 */
function formatChanges(changes, allowedKeys = null) {
    if (!changes || changes.length === 0) return null;

    const lines = changes
        .filter(c => !allowedKeys || allowedKeys.includes(c.key))
        .map(c => {
            const key = c.key.replace(/_/g, ' ');
            const before = c.old !== undefined ? `\`${String(c.old).substring(0, 100)}\`` : '*Not set*';
            const after  = c.new !== undefined ? `\`${String(c.new).substring(0, 100)}\`` : '*Not set*';
            return `• **${key}:** ${before} → ${after}`;
        });

    return lines.length > 0 ? lines.join('\n') : null;
}
