const { Events, ContainerBuilder, TextDisplayBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize, ActionRowBuilder, ButtonBuilder, ButtonStyle, SectionBuilder, ThumbnailBuilder } = require('discord.js');
const AntiMod = require('../utils/automod');
const NoPrefix = require('../utils/noprefix');
const { getSetupState, removeSetupState } = require('../utils/ticketState');
const { getSettings, saveSettings } = require('../utils/ticketData');
const {
    buildMainManageDashboard,
    buildPanelSetupPage,
    buildDashboardSetupPage,
    buildTranscriptSetupPage,
    buildRolesLimitsPage
} = require('../utils/ticketUI');
const { logToDevChannel, Logger } = require('../utils/logger');
const { buildMentionContainer, categories } = require('../utils/helpUI');
const { checkBotRank } = require('../utils/permissionCheck');
const { formatTime } = require('../utils/playerUI');
const cooldowns = new Map();

module.exports = {
    name: Events.MessageCreate,
    async execute(message) {
        if (!message.guild) return;

        // --- ANTIBOT CHAT ---
        if (message.author.bot && message.author.id !== message.client.user.id) {
            const db = require('../utils/database');
            const antibotChannels = db.get('antibot_chat', message.guild.id, []);
            if (antibotChannels.includes(message.channel.id)) {
                return message.delete().catch(() => { });
            }
        }

        if (message.author.bot) return;

        // --- INSTANT ANTINUKE PING PROTECTION (Top Priority) ---
        const AntiNuke = require('../utils/antinuke');
        const nukeSettings = AntiNuke.getSettings(message.guild.id);
        if (nukeSettings.enabled && nukeSettings.protections.everyone_ping && message.mentions.everyone) {
            if (!AntiNuke.isWhitelisted(message.guild, message.author.id, 'everyone_ping')) {
                message.delete().catch(() => { });
                AntiNuke.punish(message.guild, message.author.id, 'Unauthorized Everyone/Here Ping').catch(() => { });
                AntiNuke.log(message.guild, `⚠️ **Antinuke Triggered**\n**Executor:** <@${message.author.id}>\n**Action:** Everyone/Here Ping\n**Reason:** Unauthorized mass mention detected.`);
                return;
            }
        }

        const db = require('../utils/database');

        // --- AFK HANDLING ---
        // 1. Remove AFK if message sender was AFK
        const afkData = db.get('afk', message.author.id, null);
        if (afkData) {
            // Check if it's applicable (Global or same Server)
            if (afkData.type === 'global' || (afkData.type === 'server' && afkData.guildId === message.guild.id)) {
                db.set('afk', message.author.id, null);

                // Calculate duration
                const now = Date.now();
                const diff = now - afkData.timestamp;
                const seconds = Math.floor(diff / 1000);
                const minutes = Math.floor(seconds / 60);
                const hours = Math.floor(minutes / 60);

                let durationStr = `${seconds}s`;
                if (hours > 0) durationStr = `${hours}h ${minutes % 60}m`;
                else if (minutes > 0) durationStr = `${minutes}m ${seconds % 60}s`;

                const pings = afkData.pings || { count: 0, from: [] };
                const pingedBy = pings.from.length > 0 ? Array.from(new Set(pings.from)).slice(0, 5).join(', ') : 'No Pings';

                const welcomeSection = new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### <:Xieron_stolen_emoji_1776485050:1562334084880138271> AFK Removed!\nㅤ`),
                        new TextDisplayBuilder().setContent(`Welcome back <@${message.author.id}>!\n**Time AFK:** ${durationStr}\n**Total Pings:** ${pings.count}\n**Pinged By:** ${pingedBy}`)
                    )
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(message.author.displayAvatarURL({ size: 1024, forceStatic: false })));

                const welcomeCon = new ContainerBuilder()
                    .addSectionComponents(welcomeSection)
                    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:Cyan:1562333987836395571> You finally came back after touching grass.`));

                message.reply({ components: [welcomeCon], flags: MessageFlags.IsComponentsV2 });

                // Restore nickname
                if (message.member.manageable && message.member.displayName.startsWith('[AFK]')) {
                    message.member.setNickname(message.member.displayName.replace('[AFK] ', '')).catch(() => { });
                }
            }
        }

        // 2. Check if mentioned users are AFK
        if (message.mentions.users.size > 0) {
            message.mentions.users.forEach(async user => {
                if (user.id === message.author.id) return; // Don't track self-pings

                const mentionedAfk = db.get('afk', user.id, null);
                if (mentionedAfk) {
                    // Check if the AFK status is active in this scope
                    if (mentionedAfk.type === 'global' || (mentionedAfk.type === 'server' && mentionedAfk.guildId === message.guild.id)) {

                        // Update ping data in DB
                        if (!mentionedAfk.pings) mentionedAfk.pings = { count: 0, from: [] };
                        mentionedAfk.pings.count++;
                        if (!mentionedAfk.pings.from.includes(message.author.username)) {
                            mentionedAfk.pings.from.push(message.author.username);
                        }
                        db.set('afk', user.id, mentionedAfk);

                        const afkNoticeCon = new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(`**${user.username}** is AFK: ${mentionedAfk.reason} (<t:${Math.floor(mentionedAfk.timestamp / 1000)}:R>)`)
                            );

                        message.reply({ components: [afkNoticeCon], flags: MessageFlags.IsComponentsV2 });

                        // Handle DM notification
                        if (mentionedAfk.dm) {
                            const dmCon = new ContainerBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`### Mention Notification`),
                                    new TextDisplayBuilder().setContent(`> You were mentioned in **${message.guild.name.slice(0, 18)}${message.guild.name.length > 18 ? '...' : ''}**\n> By <@${message.author.id}>\n> While you were AFK.\n\n**Message Snapshot:**\n> "${message.content.slice(0, 26)}${message.content.length > 26 ? '...' : ''}"`)
                                )
                                .addActionRowComponents(
                                    new ActionRowBuilder().addComponents(
                                        new ButtonBuilder()
                                            .setLabel('Jump to Message')
                                            .setStyle(ButtonStyle.Link)
                                            .setURL(`https://discord.com/channels/${message.guild.id}/${message.channel.id}/${message.id}`)
                                    )
                                );
                            user.send({ components: [dmCon], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                        }
                    }
                }
            });
        }
        // --------------------

        // --- AUTOMOD BLACKLIST SETUP REDIRECT ---
        const automodState = AntiMod.getSetupState(message.author.id);

        if (automodState && automodState.guildId === message.guild.id && automodState.channelId === message.channel.id) {
            const settings = AntiMod.getSettings(message.guild.id);
            const value = message.content.trim();

            if (value.toLowerCase() === 'cancel') {
                AntiMod.removeSetupState(message.author.id);
                await message.delete().catch(() => { });
                return message.channel.send({ content: '<:sym_crossCyan:1562333934954610749> Blacklist configuration cancelled.' }).then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }

            const field = automodState.field;
            let feedback = '';

            if (field === 'add_word') {
                if (!settings.blacklistWords) settings.blacklistWords = [];
                // Check if already exists (case-insensitive)
                const exists = settings.blacklistWords.some(w => w.toLowerCase() === value.toLowerCase());
                if (exists) {
                    feedback = `⚠️ **"${value}"** is already in the blacklist!`;
                } else {
                    settings.blacklistWords.push(value);
                    AntiMod.saveSettings(message.guild.id, settings);
                    feedback = `<:TickYes:1562333941804040233> **Added "${value}" to the blacklist.**`;
                }
            } else if (field === 'remove_word') {
                if (!settings.blacklistWords) settings.blacklistWords = [];
                const initialLength = settings.blacklistWords.length;
                settings.blacklistWords = settings.blacklistWords.filter(w => w.toLowerCase() !== value.toLowerCase());

                if (settings.blacklistWords.length === initialLength) {
                    feedback = `⚠️ **"${value}"** was not found in the blacklist.`;
                } else {
                    AntiMod.saveSettings(message.guild.id, settings);
                    feedback = `<:TickYes:1562333941804040233> **Removed "${value}" from the blacklist.**`;
                }
            }

            AntiMod.removeSetupState(message.author.id);
            await message.delete().catch(() => { });

            // Refresh Dashboard - find the original dashboard message
            const recentMessages = await message.channel.messages.fetch({ limit: 20 });
            const dashMsg = recentMessages.find(m =>
                m.author.id === message.client.user.id &&
                m.components.some(row => row.components.some(b => b.data.custom_id?.startsWith('automod_')))
            );

            if (dashMsg) {
                const AntiModUI = require('../utils/automodUI');
                const newComps = [AntiModUI.buildBlacklistContainer(message.guild, settings)];
                await dashMsg.edit({ components: newComps, flags: MessageFlags.IsComponentsV2 });
            }

            const successMsg = await message.channel.send({ content: feedback });
            setTimeout(() => successMsg.delete().catch(() => { }), 4000);
            return;
        }

        // --- TICKET SETUP REDIRECT (NO MODALS) ---
        const setupState = getSetupState(message.author.id);

        if (setupState && setupState.guildId === message.guild.id && setupState.channelId === message.channel.id) {
            const settings = getSettings(message.guild.id);
            const value = message.content;

            if (value.toLowerCase() === 'cancel') {
                removeSetupState(message.author.id);
                await message.delete().catch(() => { });
                return message.channel.send({ content: '<:sym_crossCyan:1562333934954610749> Setup cancelled.', flags: (1 << 6) }).then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }

            const field = setupState.field;
            if (field === 'title') settings.customTitle = value;
            if (field === 'desc') settings.customDescription = value;
            if (field === 'footer') settings.customFooter = value === 'none' ? null : value;
            if (field === 'color') settings.customColor = value;
            if (field === 'welcome_msg') settings.welcomeMsg = value;
            if (field === 'thumbnail') settings.customThumbnail = value === 'none' ? null : value;
            if (field === 'hero') settings.customHero = value === 'none' ? null : value;
            if (field === 'limit') settings.ticketLimit = parseInt(value) || 5;

            // Dashboard Fields
            if (field === 'dash_title') settings.dashTitle = value;
            if (field === 'dash_color') settings.dashColor = value;
            if (field === 'dash_thumbnail') settings.dashThumbnail = value;
            if (field === 'dash_hero') settings.dashHero = value === 'none' ? null : value;
            if (field === 'dash_footer') settings.dashFooter = value === 'none' ? null : value;
            if (field === 'ping_content') settings.pingContent = value;

            saveSettings(message.guild.id, settings);
            removeSetupState(message.author.id);
            await message.delete().catch(() => { });

            // Refresh Dashboard - find the original dashboard message
            const recentMessages = await message.channel.messages.fetch({ limit: 20 });
            const dashMsg = recentMessages.find(m =>
                m.author.id === message.client.user.id &&
                m.components.some(row => row.components.some(b => b.data.custom_id?.startsWith('ticket_')))
            );

            if (dashMsg) {
                const allButtons = dashMsg.components.flatMap(row => row.components);
                // Page Identification
                const isPanel = allButtons.some(b => b.data.custom_id === 'ticket_edit_title');
                const isWelcome = allButtons.some(b => b.data.custom_id === 'ticket_edit_welcome_msg');
                const isTranscript = allButtons.some(b => b.data.custom_id === 'ticket_page_transcript_logs');
                const isRoles = allButtons.some(b => b.data.custom_id === 'ticket_edit_limit');

                let newComps = [buildMainManageDashboard(settings)];
                if (isPanel) newComps = [buildPanelSetupPage(settings)];
                if (isWelcome) newComps = [buildDashboardSetupPage(settings)];
                if (isTranscript) newComps = [buildTranscriptSetupPage(settings)];
                if (isRoles) newComps = [buildRolesLimitsPage(settings)];

                await dashMsg.edit({ components: newComps, flags: MessageFlags.IsComponentsV2 });
            }

            const successMsg = await message.channel.send({ content: `<:TickYes:1562333941804040233> **Successfully updated ${field}!** (The message you sent has been deleted for privacy)` });
            setTimeout(() => successMsg.delete().catch(() => { }), 4000);
            return;
        }

        // --- REACTION ROLE SETUP REDIRECT ---
        const { getRRState, setRRState, removeRRState } = require('../utils/rrState');
        const rrState = getRRState(message.author.id);

        if (rrState && rrState.guildId === message.guild.id && rrState.channelId === message.channel.id) {
            const { EmbedBuilder } = require('discord.js');
            const value = message.content;
            if (value.toLowerCase() === 'cancel') {
                removeRRState(message.author.id);
                await message.delete().catch(() => { });
                return message.channel.send({ content: '<:sym_crossCyan:1562333934954610749> Setup cancelled.' }).then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }

            // State Machine
            if (rrState.step === 'channel') {
                const targetChannel = message.mentions.channels.first() || message.guild.channels.cache.get(value);
                if (!targetChannel || targetChannel.type !== 0) {
                    return message.reply('Please mention a valid text channel.').then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
                }
                rrState.targetChannelId = targetChannel.id;
                rrState.step = 'title';
                setRRState(message.author.id, rrState);
                await message.delete().catch(() => { });
                return message.channel.send('<:TickYes:1562333941804040233> **Channel set.** Now, please enter the **Title** for the embed.').then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }

            if (rrState.step === 'title') {
                rrState.data.title = value;
                rrState.step = 'description';
                setRRState(message.author.id, rrState);
                await message.delete().catch(() => { });
                return message.channel.send('<:TickYes:1562333941804040233> **Title set.** Now, please enter the **Description** for the embed.').then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }

            if (rrState.step === 'description') {
                rrState.data.description = value;
                rrState.step = 'roles';
                setRRState(message.author.id, rrState);
                await message.delete().catch(() => { });
                return message.channel.send('<:TickYes:1562333941804040233> **Description set.** Now, please enter the **Emoji and Role** pair (e.g. `🔥 @Role`).\n\nType **finish** when you are done adding roles.').then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }

            if (rrState.step === 'roles') {
                if (value.toLowerCase() === 'finish') {
                    if (rrState.data.reactions.length === 0) {
                        return message.reply('You must add at least one emoji/role pair.').then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
                    }

                    // Finalize
                    const channel = message.guild.channels.cache.get(rrState.targetChannelId);
                    if (!channel) return message.reply('Could not find the target channel.').then(m => setTimeout(() => m.delete().catch(() => { }), 3000));

                    const embed = new EmbedBuilder()
                        .setTitle(rrState.data.title)
                        .setDescription(rrState.data.description)
                        .setColor('#2b2d31')
                        .setFooter({ text: 'The Blueshot | Reaction Roles' });

                    const rrMsg = await channel.send({ embeds: [embed] });
                    const rrData = db.get('reactionroles', message.guild.id, {});
                    rrData[rrMsg.id] = { channelId: channel.id, reactions: {} };

                    for (const pair of rrState.data.reactions) {
                        await rrMsg.react(pair.emoji).catch(() => { });
                        rrData[rrMsg.id].reactions[pair.emojiId] = pair.roleId;
                    }

                    await db.set('reactionroles', message.guild.id, rrData);
                    removeRRState(message.author.id);
                    await message.delete().catch(() => { });
                    return message.channel.send('🎉 **Reaction Role Embed Created Successfully!**');
                }

                const args = value.split(/ +/);
                const emoji = args[0];
                const roleMention = args[1];
                const role = message.mentions.roles.first() || message.guild.roles.cache.get(roleMention);

                if (!emoji || !role) {
                    return message.reply('Invalid format. Please use `Emoji @Role`.').then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
                }

                let emojiId = emoji;
                const customEmojiMatch = emoji.match(/<a?:.+:(\d+)>/);
                if (customEmojiMatch) emojiId = customEmojiMatch[1];

                rrState.data.reactions.push({ emoji, emojiId, roleId: role.id });
                setRRState(message.author.id, rrState);
                await message.delete().catch(() => { });
                return message.channel.send(`<:TickYes:1562333941804040233> **Added:** ${emoji} -> <@&${role.id}>. Add another pair or type **finish**.`).then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }
        }
        // --- NODE SETUP REDIRECT ---
        const { getNodeState, removeNodeState } = require('../utils/nodeState');
        const nodeState = getNodeState(message.author.id);

        if (nodeState && nodeState.guildId === message.guild.id && nodeState.channelId === message.channel.id) {
            const value = message.content;
            if (value.toLowerCase() === 'cancel') {
                removeNodeState(message.author.id);
                await message.delete().catch(() => { });
                return message.channel.send({ content: '<:sym_crossCyan:1562333934954610749> Node setup cancelled.' }).then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }

            // Simple Parsing
            const lines = value.split('\n');
            const nameMatch = value.match(/node name\s*:\s*(.+)/i);
            const hostMatch = value.match(/Host\s*:\s*(.+)/i);
            const portMatch = value.match(/Port\s*:\s*(\d+)/i);
            const passMatch = value.match(/Password\s*:\s*"(.+)"/i) || value.match(/Password\s*:\s*(.+)/i);
            const secureMatch = value.match(/Secure\s*:\s*(true|false)/i);

            if (!hostMatch || !portMatch || !passMatch) {
                return message.reply('<:sym_crossCyan:1562333934954610749> **Invalid Format!** Please ensure you copy the format correctly including Host, Port, and Password.').then(m => setTimeout(() => m.delete().catch(() => { }), 5000));
            }

            const name = nameMatch ? nameMatch[1].trim() : `Custom Node ${Date.now()}`;
            const host = hostMatch[1].trim().replace(/`/g, '');
            const port = parseInt(portMatch[1]);
            const password = passMatch[1].trim().replace(/"/g, '').replace(/`/g, '');
            const secure = secureMatch ? secureMatch[1].toLowerCase() === 'true' : false;

            const newNode = { name, host, port, password, secure, reconnectTries: 10 };

            try {
                // Add to Poru
                message.client.poru.addNode(newNode);

                // Persist to DB
                const customNodes = db.get('global', 'custom_nodes', []);
                customNodes.push(newNode);
                await db.set('global', 'custom_nodes', customNodes);

                removeNodeState(message.author.id);
                await message.delete().catch(() => { });
                return message.channel.send(`<:TickYes:1562333941804040233> **Successfully added Lavalink Node: \`${name}\`**\nIt is now available for use and reconnection.`);
            } catch (err) {
                console.error('Failed to add node:', err);
                return message.reply(`<:sym_crossCyan:1562333934954610749> **Failed to add node:** ${err.message}`);
            }
        }

        // --- AUTOMOD PROTECTION SYSTEM ---
        const autoModSettings = AntiMod.getSettings(message.guild.id);

        if (autoModSettings.enabled) {
            let triggered = false;
            let reason = '';

            const whitelisted = AntiMod.isWhitelisted(message);

            // Check if user is whitelisted or admin
            if (!whitelisted) {
                if (autoModSettings.protections.anti_spam && AntiMod.checkSpam(message)) {
                    triggered = true; reason = 'Message Spamming';
                }
                if (!triggered && autoModSettings.protections.anti_invites && await AntiMod.checkInvites(message)) {
                    triggered = true; reason = 'Discord Invite Link';
                }
                if (!triggered && autoModSettings.protections.anti_link && AntiMod.checkLinks(message.content)) {
                    triggered = true; reason = 'External Link';
                }
                if (!triggered && autoModSettings.protections.anti_nsfw && AntiMod.checkNSFW(message.content)) {
                    triggered = true; reason = 'NSFW Content Link';
                }
                if (!triggered && autoModSettings.protections.anti_caps && AntiMod.checkCaps(message.content)) {
                    triggered = true; reason = 'Excessive Caps';
                }
                if (!triggered && autoModSettings.protections.anti_mention) {
                    const mentionData = AntiMod.checkMentions(message);
                    if (mentionData.triggered) {
                        triggered = true;
                        reason = `Mass Mentioning (${mentionData.count} pings)`;
                    }
                }
                if (!triggered && autoModSettings.protections.anti_emoji && AntiMod.checkEmojis(message.content)) {
                    triggered = true; reason = 'Emoji Spam';
                }
                if (!triggered && autoModSettings.protections.anti_blacklist && AntiMod.checkBlacklist(message.content, autoModSettings.blacklistWords)) {
                    triggered = true; reason = 'Blacklisted Word';
                }

                if (triggered) {
                    message.delete().catch(() => { });
                    AntiMod.punish(message, reason);
                    AntiMod.log(message.guild, `⚠️ **Automod Triggered**\n**Executor:** <@${message.author.id}>\n**Violation:** ${reason}\n**Action Taken:** ${autoModSettings.punishment.toUpperCase()}`);
                    return; // Stop further processing if automod triggered
                }
            }
        }
        // ----------------------------------------------

        // --- AUTOREACT SYSTEM ---
        const autoReactSettings = db.get('autoreact', message.guild.id, { channels: {}, triggers: {} });

        // 1. Channel-wide Reactions
        if (autoReactSettings.channels && autoReactSettings.channels[message.channel.id]) {
            message.react(autoReactSettings.channels[message.channel.id]).catch(() => { });
        }

        // 2. Word Triggers (Handles partial matches as requested)
        if (autoReactSettings.triggers) {
            const content = message.content.toLowerCase();
            for (const [word, emoji] of Object.entries(autoReactSettings.triggers)) {
                if (content.includes(word)) {
                    message.react(emoji).catch(() => { });
                }
            }
        }
        // -------------------------

        // --- AUTORESPONDER SYSTEM ---
        const arSettings = db.get('autoresponder', message.guild.id, { responders: {} });
        if (arSettings.responders) {
            const content = message.content.toLowerCase();
            for (const [trigger, ar] of Object.entries(arSettings.responders)) {
                const trigLower = trigger.toLowerCase();
                let triggered = false;

                if (ar.matchType === 'exact') {
                    triggered = (content === trigLower);
                } else { // default to contains
                    triggered = content.includes(trigLower);
                }

                if (triggered) {
                    let replyText = ar.response;
                    const vars = {
                        '{user}': `<@${message.author.id}>`,
                        '{member}': `<@${message.author.id}>`,
                        '{user_name}': message.author.username,
                        '{username}': message.author.username,
                        '{guild}': message.guild.name,
                        '{server}': message.guild.name,
                        '{member_count}': message.guild.memberCount.toString(),
                    };
                    for (const [key, value] of Object.entries(vars)) {
                        const regex = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
                        replyText = replyText.replace(regex, value);
                    }
                    message.reply({ content: replyText, allowedMentions: { repliedUser: true } }).catch(() => { });
                    break; // Trigger only one autoresponder per message to prevent loops/spam
                }
            }
        }
        // -----------------------------

        const prefixData = db.get('prefixes', message.guild.id, { prefix: process.env.PREFIX || '?' });
        const prefixes = [prefixData.prefix, process.env.PREFIX || '?', '?']; // Support custom, env, and default

        const mentionPrefix = `<@${message.client.user.id}>`;
        const mentionPrefixNickname = `<@!${message.client.user.id}>`;

        const isNoPrefixUser = NoPrefix.isNoPrefix(message.author.id) || db.isDeveloper(message.author.id);

        const aliases = {
            // Music Aliases
            'j': 'join', 'dc': 'leave', 'stop': 'leave', 'p': 'play',
            'ap': 'autoplay', 's': 'skip', 'q': 'queue', 'rt': 'removetrack',
            'rs': 'resume', 'np': 'noprefix', 'nop': 'nowplaying', 'vol': 'volume',

            // Custom Autoresponder Aliases
            'ar': 'autoresponder', 'autoresponder': 'autoresponder',

            // Antinuke Aliases
            'eo': 'extraowner', 'mwl': 'multiwhitelist', 'swl': 'serverwl', 'wl': 'whitelist', 'unwl': 'unwhitelist',

            // Moderation Aliases
            'stfu': 'timeout', 'chup': 'timeout', 'tm': 'timeout', 'mute': 'timeout',
            'unstfu': 'untimeout', 'unchup': 'untimeout', 'unmute': 'untimeout',
            'ban': 'ban', 'fuckban': 'ban', 'unban': 'unban', 'unfuckban': 'unban',
            'purge': 'clear', 'clean': 'clear', 'cl': 'clear',
            'warnlist': 'warn', 'warnremove': 'warn',
            'nickall': 'nick', 'nickresetall': 'nick', 'mc': 'membercount',
            'btrole': 'boostrole',

            // Giveaway Aliases
            'gstart': 'giveaway', 'gend': 'giveaway', 'greroll': 'giveaway',
            'glist': 'giveaway', 'gdelete': 'giveaway',

            // Utility Aliases
            'h': 'help', 'av': 'avatar', 'bn': 'banner', 'ui': 'profile', 'pr': 'profile', 'userinfo': 'profile',
            'si': 'serverinfo', 'sicon': 'servericon', 'bi': 'botinfo', 'lb': 'leaderboard', 'inv': 'invite',
            'sbanner': 'serverbanner', 'restart': 'reboot', 'prefix': 'setprefix',
            'sle': 'serverleave', 'steala': 'stealall', 'sm': 'suggest', 'dc': 'leave',
            'pad': 'premium', 'padd': 'premium', 'prem': 'premium',
            'ytverify': 'ytverify', 'verify': 'ytverify', 'ytv': 'ytverify',
            'rr': 'reactionrole', 'reactionrole': 'reactionrole', 'rrcreate': 'reactionrole',
            'vck': 'vckick', 'vcm': 'vcmute', 'vcu': 'vcunmute', 'vcd': 'vcdeafen', 'vcud': 'vcundeafen',
            'vcmv': 'vcmove', 'vcl': 'vclock', 'vcul': 'vcunlock', 'node': 'lavalink',

            // Roleplay / Fun Aliases
            'ass': 'roleplayaction', 'toys': 'roleplayaction', 'yuri': 'roleplayaction', 'boobs': 'roleplayaction', 'pussy': 'roleplayaction',
            'futa': 'roleplayaction', 'neko': 'roleplayaction', 'feet': 'roleplayaction', 'cum': 'roleplayaction', 'blowjob': 'roleplayaction',
            'boobjob': 'roleplayaction', 'handjob': 'roleplayaction', 'pussylick': 'roleplayaction', 'whip': 'roleplayaction', 'bdsm': 'roleplayaction',
            'cuddle': 'roleplayaction', 'hug': 'roleplayaction', 'kiss': 'roleplayaction', 'feed': 'roleplayaction', 'poke': 'roleplayaction',
            'slap': 'roleplayaction', 'tickle': 'roleplayaction', 'pat': 'roleplayaction', 'shoot': 'roleplayaction', 'bite': 'roleplayaction',
            'lurk': 'roleplayaction', 'punch': 'roleplayaction', 'highfive': 'roleplayaction', 'wave': 'roleplayaction', 'peck': 'roleplayaction',
            'sleep': 'roleplayaction', 'wink': 'roleplayaction', 'dance': 'roleplayaction', 'yawn': 'roleplayaction', 'nom': 'roleplayaction',
            'yeet': 'roleplayaction', 'blush': 'roleplayaction', 'think': 'roleplayaction', 'bored': 'roleplayaction', 'stare': 'roleplayaction',
            'nod': 'roleplayaction', 'handhold': 'roleplayaction', 'smug': 'roleplayaction', 'fuck': 'roleplayaction', 'spank': 'roleplayaction',
            'nutkick': 'roleplayaction', 'dih': 'roleplayaction', 'gay': 'roleplayaction', 'lesbian': 'roleplayaction', 'retarded': 'roleplayaction',
            'trans': 'roleplayaction', 'hot': 'roleplayaction', 'cute': 'roleplayaction', 'joke': 'roleplayaction', 'kill': 'roleplayaction', 'stab': 'roleplayaction'
        };

        let usedPrefix = '';
        const foundPrefix = prefixes
            .sort((a, b) => b.length - a.length)
            .find(p => message.content.toLowerCase().startsWith(p.toLowerCase()));

        if (foundPrefix) {
            if (message.content[foundPrefix.length] === ' ') return;
            usedPrefix = foundPrefix;
        } else if (message.content.startsWith(mentionPrefix)) {
            usedPrefix = mentionPrefix;
        } else if (message.content.startsWith(mentionPrefixNickname)) {
            usedPrefix = mentionPrefixNickname;
        } else if (isNoPrefixUser) {
            const firstWord = message.content.split(/ +/)[0].toLowerCase();
            const cmdName = aliases[firstWord] || firstWord;
            if (message.client.commands.has(cmdName)) {
                usedPrefix = '';
            } else {
                return;
            }
        } else {
            // Specific commands allowed without prefix for everyone
            const firstWord = message.content.split(/ +/)[0].toLowerCase();
            const cmdName = aliases[firstWord] || firstWord;

            const isConfigCmd = ['ar', 'autoresponder'].includes(cmdName);
            const hasPerms = message.member && (message.member.permissions.has('ManageGuild') || message.member.permissions.has('Administrator'));

            const isKickCmd = cmdName === 'kick';
            const hasKickPerms = message.member && (message.member.permissions.has('KickMembers') || message.member.permissions.has('Administrator'));

            const isBanCmd = ['ban', 'fuckban'].includes(cmdName);
            const hasBanPerms = message.member && (message.member.permissions.has('BanMembers') || message.member.permissions.has('Administrator'));

            const isTimeoutCmd = ['timeout', 'stfu', 'mute', 'tm', 'chup'].includes(cmdName);
            const hasTimeoutPerms = message.member && (message.member.permissions.has('ModerateMembers') || message.member.permissions.has('Administrator'));

            if (
                ['ytverify', 'verify', 'volume', 'vol', 'afk'].includes(cmdName) ||
                (isConfigCmd && hasPerms) ||
                (isKickCmd && hasKickPerms) ||
                (isBanCmd && hasBanPerms) ||
                (isTimeoutCmd && hasTimeoutPerms)
            ) {
                usedPrefix = '';
            } else {
                return;
            }
        }

        const args = usedPrefix ? message.content.slice(usedPrefix.length).trim().split(/ +/) : message.content.trim().split(/ +/);
        const originalName = args.shift()?.toLowerCase();
        let commandName = originalName;

        if (!originalName && usedPrefix.startsWith('<@')) {
            const primaryPrefix = prefixes[0] || '?';
            return message.reply({ components: [buildMentionContainer(primaryPrefix, message.author, message.guild, message.client)], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
        }

        if (aliases[commandName]) {
            commandName = aliases[commandName];
        }

        // Subcommand Mapping for Alias-style triggers (e.g. ?gstart -> giveaway start)
        const subMap = {
            'gstart': 'start', 'gend': 'end', 'greroll': 'reroll', 'glist': 'list', 'gdelete': 'delete',
            'warnlist': 'list', 'warnremove': 'clear',
            'nickall': 'all', 'nickresetall': 'reset',
            'pad': 'add', 'padd': 'add',
            'rrcreate': 'setup'
        };

        // --- BOT RANK & PERMISSION SECURITY (Groove-Grade) ---
        const isOwner = db.isDeveloper(message.author.id);

        // --- IGNORED CHANNEL CHECK ---
        const ignoredData = db.get('ignored_channels', message.guild.id, { channels: [] });
        if (ignoredData.channels.includes(message.channel.id)) {
            const canManage = message.member.permissions.has('Administrator') || message.member.permissions.has('ManageChannels');

            // Allow only owner/admin to run 'ignore' to undo the setting
            if (commandName !== 'ignore' && !isOwner) return;
            // Even if admin, we skip regular commands to show it's working
            if (commandName !== 'ignore' && canManage && !isOwner) return;
        }
        // -----------------------------

        const command = message.client.commands.get(commandName);
        if (!command) {
            const allPlanned = Object.values(categories).flat();
            if (allPlanned.includes(commandName)) {
                const devMsg = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### 🛠️ Under Development`),
                        new TextDisplayBuilder().setContent(`The command \`${commandName}\` is currently being built by our developers and is not yet available for public use.\n\n**Status:** Developers have been notified of your interest!`)
                    );
                await message.reply({ components: [devMsg], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });

                await logToDevChannel(message.client, 'usage', { commandName, userTag: message.author.tag, userId: message.author.id, guildName: message.guild.name, guildId: message.guild.id, channelId: message.channel.id });
                return;
            }
            return;
        }

        const isWhitelisted = AntiNuke.isWhitelisted(message.guild, message.author.id);

        // 0. Developer-Only Hard Check
        const devCommands = ['lavalink', 'node', 'slist', 'team', 'noprefix', 'eval', 'reboot', 'backup', 'broadcastdm', 'testdm', 'testunban', 'serverleave', 'serverwl'];
        if (devCommands.includes(commandName) && !isOwner) {
            const rankErr = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### Access Restricted`),
                    new TextDisplayBuilder().setContent(`The command \`${commandName}\` is restricted to **Bot Developers** only.`)
                );
            return message.reply({ components: [rankErr], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
        }

        // 1. Bot-Level Rank Check (Owner/Staff/Manager/etc)
        const requiredBotRank = command.rank || (command.owner ? 'Owner' : null);
        if (requiredBotRank) {
            const hasBotRank = await checkBotRank(message.author.id, requiredBotRank, message.client, commandName);
            if (!hasBotRank) {
                const rankErr = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### 🛡️ Access Restricted`),
                        new TextDisplayBuilder().setContent(`The command \`${commandName}\` requires **${requiredBotRank}** bot authorization.\n\nOnly authorized bot team members can perform this action.`)
                    );
                return message.reply({ components: [rankErr], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
            }
        }

        // 2. Discord-Level Permission Check
        const requiredPerms = command.data.default_member_permissions || (command.data.toJSON ? command.data.toJSON().default_member_permissions : null);
        if (requiredPerms && !isOwner) {
            const permsBigInt = BigInt(requiredPerms);
            if (!message.member.permissions.has(permsBigInt)) {
                const { PermissionsBitField } = require('discord.js');
                const missingPerms = new PermissionsBitField(permsBigInt).toArray().filter(p => !message.member.permissions.has(p));
                const permNames = missingPerms.join(', ') || 'Authorized Access';

                const permErrContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### 🛡️ Unauthorized Action`),
                        new TextDisplayBuilder().setContent(`You do not have the required permissions to execute this command.\n\n**Required:** \`${permNames}\``)
                    );
                return message.reply({ components: [permErrContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
            }
        }
        // ------------------------------------------

        // --- MUSIC COMMAND VC CHECK ---
        if (categories.Music.includes(commandName) && !isOwner) {
            if (!message.member?.voice?.channelId) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **You must join a voice channel to use this.**')
                );
                return message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
            }

            if (message.guild.members.me.voice.channelId && message.member.voice.channelId !== message.guild.members.me.voice.channelId) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **You must be in the same voice channel to use this.**')
                );
                return message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
            }
        }

        // --- PRE-FETCHING FOR ACCURACY ---
        // Ensure all mentioned members are fully fetched to avoid cache misses in commands
        if (message.mentions.users.size > 0) {
            await message.guild.members.fetch({ user: Array.from(message.mentions.users.keys()) }).catch(() => { });
        }

        // Also fetch any raw snowflake IDs found in the arguments to prevent cache misses
        if (args && args.length > 0) {
            const rawIds = args
                .map(arg => {
                    const matches = arg.match(/^<@!?(\d+)>$/) || [null, arg];
                    return matches[1];
                })
                .filter(id => id && /^\d{17,19}$/.test(id));

            if (rawIds.length > 0) {
                await Promise.all(
                    rawIds.map(async (id) => {
                        try {
                            if (!message.client.users.cache.has(id)) {
                                await message.client.users.fetch(id).catch(() => { });
                            }
                            if (message.guild && !message.guild.members.cache.has(id)) {
                                await message.guild.members.fetch(id).catch(() => { });
                            }
                        } catch (e) { }
                    })
                ).catch(() => { });
            }
        }
        // ----------------------------------

        // --- MOCK INTERACTION FOR PREFIX COMMANDS ---
        let replyMessage;
        const interactionMock = {
            client: message.client,
            isMock: true,
            isOwner: isOwner,
            _rawName: originalName,
            originalMessage: message,
            user: message.author,
            member: message.member,
            guild: message.guild,
            guildId: message.guild.id,
            channelId: message.channel.id,
            channel: message.channel,
            createdTimestamp: message.createdTimestamp,
            isChatInputCommand: () => true,
            isCommand: () => true,
            isButton: () => false,
            options: {
                getSubcommand: () => {
                    if (subMap[originalName]) return subMap[originalName];

                    const commandData = command.data.toJSON ? command.data.toJSON() : command.data;
                    const subcommands = (commandData.options || []).filter(opt => opt.type === 1);
                    if (subcommands.length > 0 && args.length > 0) {
                        const sub = subcommands.find(s => s.name === args[0].toLowerCase());
                        if (sub) return sub.name;
                    }
                    return null;
                },
                getSubcommandGroup: () => null,
                getString: (name) => {
                    const commandData = command.data.toJSON ? command.data.toJSON() : command.data;
                    const subName = interactionMock.options.getSubcommand();
                    let options = (commandData.options || []).filter(o => ![1, 2].includes(o.type)); // Filter out subcommands and groups

                    if (subName) {
                        const sub = (commandData.options || []).find(o => o.name === subName);
                        options = (sub?.options || []).filter(o => ![1, 2].includes(o.type));
                    }

                    const optIndex = options.findIndex(o => o.name === name);
                    if (optIndex === -1) return null;

                    const isDirectSub = !!subMap[originalName];
                    const localArgs = (subName && !isDirectSub) ? args.slice(1) : [...args];

                    // Logic: If it's a string, and it's either the last option or there are missing args, join them
                    const isLastOption = optIndex === options.length - 1;
                    const isString = options[optIndex].type === 3;

                    if (isString && isLastOption) {
                        return localArgs.slice(optIndex).join(' ') || null;
                    }

                    return localArgs[optIndex] || null;
                },
                getInteger: (name) => {
                    const val = interactionMock.options.getString(name);
                    return val ? parseInt(val) : null;
                },
                getNumber: (name) => {
                    const val = interactionMock.options.getString(name);
                    return val ? parseFloat(val) : null;
                },
                getBoolean: (name) => {
                    const val = interactionMock.options.getString(name);
                    return val === 'true' || val === 'yes' || val === 'on';
                },
                getUser: (name) => {
                    const rawVal = interactionMock.options.getString(name);
                    if (!rawVal) return null;
                    const matches = rawVal.match(/^<@!?(\d+)>$/);
                    const id = matches ? matches[1] : rawVal;

                    const mentioned = message.mentions.users.get(id);
                    if (mentioned) return mentioned;
                    return message.client.users.cache.get(id) || null;
                },
                getMember: (name) => {
                    const rawVal = interactionMock.options.getString(name);
                    if (!rawVal) return null;
                    const matches = rawVal.match(/^<@!?(\d+)>$/);
                    const id = matches ? matches[1] : rawVal;

                    const mentioned = message.mentions.members.get(id);
                    if (mentioned) return mentioned;
                    return message.guild?.members.cache.get(id) || null;
                },
                getChannel: (name) => {
                    const rawVal = interactionMock.options.getString(name);
                    if (!rawVal) return null;
                    const matches = rawVal.match(/^<#(\d+)>$/);
                    const id = matches ? matches[1] : rawVal;

                    const mentioned = message.mentions.channels.get(id);
                    if (mentioned) return mentioned;
                    return message.guild?.channels.cache.get(id) || null;
                },
                getRole: (name) => {
                    const rawVal = interactionMock.options.getString(name);
                    if (!rawVal) return null;
                    const matches = rawVal.match(/^<@&(\d+)>$/);
                    const id = matches ? matches[1] : rawVal;

                    const mentioned = message.mentions.roles.get(id);
                    if (mentioned) return mentioned;
                    return message.guild?.roles.cache.get(id) || null;
                }
            },
            reply: async (data) => {
                interactionMock.replied = true;
                const payload = typeof data === 'string' ? { content: data } : { ...data };
                try {
                    payload.allowedMentions = { parse: [] };
                    if (payload.components && payload.components[0] && (payload.components[0].type === 17 || payload.components[0] instanceof ContainerBuilder)) {
                        payload.flags = MessageFlags.IsComponentsV2;
                        delete payload.content;
                        payload.allowedMentions = { repliedUser: false };
                        replyMessage = await message.reply(payload);
                    } else {
                        replyMessage = await message.reply(payload);
                    }
                    return replyMessage;
                } catch (e) {
                    // Swallow Missing Permissions errors
                    if (e.code === 50013 || e.code === 50001) return null;
                    
                    // If we can't reply due to missing Read Message History (160002), fallback to regular send
                    if (e.code === 160002) {
                        // Remove the reply reference before sending
                        if (payload.reply) delete payload.reply;
                        replyMessage = await message.channel.send(payload).catch(() => null);
                        return replyMessage;
                    }
                    
                    console.error("Mock Reply Error:", e);
                    replyMessage = await message.channel.send(payload).catch(() => { });
                    return replyMessage;
                }
            },
            deferReply: async () => {
                interactionMock.deferred = true;
                // No message sent here to keep prefix commands clean and instant
                return;
            },
            editReply: async (data) => {
                try {
                    if (!replyMessage) return await interactionMock.reply(data);
                    const payload = typeof data === 'string' ? { content: data } : { ...data };
                    payload.allowedMentions = { parse: [] };

                    if (payload.components && payload.components[0] && (payload.components[0].type === 17 || payload.components[0] instanceof ContainerBuilder)) {
                        payload.flags = MessageFlags.IsComponentsV2;
                        delete payload.content;
                    }

                    return await replyMessage.edit(payload);
                } catch (e) {
                    if (e.code === 10008) return; // Ignore Unknown Message
                    console.error("Mock Edit Error:", e);
                    if (replyMessage) return await replyMessage.edit(data).catch(() => { });
                }
            },
            followUp: async (data) => interactionMock.reply(data),
            fetchReply: async () => replyMessage,
            deleteReply: async () => {
                if (replyMessage) return await replyMessage.delete().catch(() => { });
            }
        };

        // --- PREMIUM USAGE GUIDANCE SYSTEM ---
        const commandData = command.data.toJSON ? command.data.toJSON() : command.data;
        const subName = interactionMock.options.getSubcommand();
        const isDirectSub = !!subMap[interactionMock._rawName];

        let activeOptions = commandData.options || [];
        if (subName) {
            const sub = activeOptions.find(o => o.name === subName);
            if (sub) activeOptions = sub.options || [];
        }

        const requiredOptions = activeOptions.filter(opt => opt.required);
        const providedArgsCount = (subName && !isDirectSub ? args.slice(1) : args).length + (message.attachments.size);

        // Check if subcommands exist but none were used
        const hasSubcommands = (commandData.options || []).some(o => o.type === 1);
        let needsUsage = providedArgsCount < requiredOptions.length;
        if (hasSubcommands && !subName && !command.allowNoSubcommand) needsUsage = true;


        if (needsUsage) {
            let usageStr = `${usedPrefix}${isDirectSub ? interactionMock._rawName : commandData.name}${subName && !isDirectSub ? ` ${subName}` : ''}`;

            const usageEmbed = {
                type: 17, // Container
                accent_color: 0x2b2d31,
                components: [
                    {
                        type: 10, // Text Display
                        content: `### <:utility:1562334087887331333> **INTERFACE | ${isDirectSub ? interactionMock._rawName.toUpperCase() : commandData.name.toUpperCase()}**\n\`${usageStr} ${activeOptions.map(o => o.required ? `<${o.name}>` : `[${o.name}]`).join(' ')}\``
                    },
                    { type: 14, style: 1 }, // Divider
                    {
                        type: 14, // Spacing Separator
                        spacing: 2 // Large Spacing
                    },
                    {
                        type: 10, // Text Display
                        content: `**Parameters**\n${activeOptions.map(opt => `**[${opt.name}]** • ${opt.description}`).join('\n') || '-# No parameters required.'}`
                    }
                ]
            };

            return message.reply({ components: [usageEmbed], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } });
        }
        // ------------------------------------------

        // --- PREMIUM CHECK ---
        if (command.premium && !interactionMock.isOwner) {
            const Premium = require('../utils/premium');
            const isPremium = Premium.isPremiumGuild(message.guild.id) || Premium.isPremiumUser(message.author.id);

            if (!isPremium) {
                const premiumMsg = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(`### <a:premium:1562333991015813142> PREMIUM ACCESS REQUIRED`),
                                new TextDisplayBuilder().setContent(`The command \`${usedPrefix}${commandName}\` is a **Premium Only** feature.\n\nUnlock this and other powerful tools by upgrading your subscription.`)
                            )
                    );

                const row = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setLabel('Get Premium').setStyle(ButtonStyle.Link).setURL('https://discord.gg/3HYkqmuVth'),
                    new ButtonBuilder().setLabel('Premium Status').setCustomId('premium_status_check').setStyle(ButtonStyle.Secondary)
                );

                return message.reply({
                    components: [premiumMsg, row],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                });
            }
        }
        // -----------------------

        // --- COOLDOWN SYSTEM (Prevent Rate Limits) ---
        if (!cooldowns.has(commandName)) {
            cooldowns.set(commandName, new Map());
        }

        const now = Date.now();
        const timestamps = cooldowns.get(commandName);

        // Dynamic Cooldown based on Category
        let cooldownAmount = (command.cooldown || 3) * 1000;

        // Automatic category detection if no specific cooldown set
        if (!command.cooldown) {
            if (categories.Music.includes(commandName)) cooldownAmount = 3000;
            else if (categories.Moderation.includes(commandName)) cooldownAmount = 1500;
            else if (categories.Antinuke.includes(commandName)) cooldownAmount = 5000;
            else if (categories.Giveaway.includes(commandName)) cooldownAmount = 4000;
            else if (categories.Utility.includes(commandName)) cooldownAmount = 1000;
            else if (categories.Voice.includes(commandName)) cooldownAmount = 2000;
            else if (categories.Premium.includes(commandName)) cooldownAmount = 5000;
        }

        // Owners/Whitelisted bypass cooldowns
        // (isOwner and isWhitelisted are already declared above)

        // Fetch user rank for scaling
        const profile = message.client.db.get('bot_profiles', message.author.id, { rank: 'User' });
        const userRank = profile.rank || 'User';
        const hierarchy = ['User', 'VIP', 'Staff', 'Admin', 'Developer', 'Owner'];
        const rankIndex = hierarchy.indexOf(userRank);

        // Scale cooldown based on rank
        if (rankIndex >= 5 || isOwner) cooldownAmount *= 0.2; // Dev/Owner: 80% Faster (e.g. 0.6s for music, 0.2s for utility)
        else if (rankIndex >= 3) cooldownAmount *= 0.5; // Admin/Manager: 50% Faster
        else if (rankIndex >= 1) cooldownAmount *= 0.8; // VIP/Staff: 20% Faster

        if (timestamps.has(message.author.id) && cooldownAmount > 0) {
            const expirationTime = timestamps.get(message.author.id) + cooldownAmount;
            if (now < expirationTime) {
                const timeLeft = ((expirationTime - now) / 1000).toFixed(1);

                const cooldownMsg = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### Slow Down!`),
                        new TextDisplayBuilder().setContent(`Please wait \`${timeLeft}s\` before using \`${commandName}\` again.`)
                    );

                return message.reply({
                    components: [cooldownMsg],
                    flags: MessageFlags.IsComponentsV2,
                    allowedMentions: { parse: [] }
                }).then(m => setTimeout(() => m.delete().catch(() => { }), 3000));
            }
        }

        if (cooldownAmount > 0) {
            timestamps.set(message.author.id, now);
            setTimeout(() => timestamps.delete(message.author.id), cooldownAmount);
        }
        // ----------------------------------------------

        try {
            Logger.trackCommand(message.client, message.guild.id, message.author.username, commandName);
            await command.execute(interactionMock, args);

            // Start inactivity timer for prefix command responses
            const { resetPanelTimeout } = require('../utils/panelHandler');
            const reply = await interactionMock.fetchReply();
            if (reply && reply.components?.length > 0) {
                resetPanelTimeout(interactionMock);
            }
        } catch (error) {
            console.error(`[COMMAND ERROR] ${commandName}:`, error);
            await logToDevChannel(message.client, 'error', { commandName, userTag: message.author.tag, userId: message.author.id, guildName: message.guild.name, guildId: message.guild.id, channelId: message.channel.id, error });

            let errContainer;
            if (error.message && error.message.includes('No nodes are available')) {
                errContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Music Servers Offline**`),
                        new TextDisplayBuilder().setContent(`All music nodes are currently unavailable or restarting. Please try again in a few moments.`)
                    );
            } else {
                errContainer = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> Technical Error`),
                        new TextDisplayBuilder().setContent(`This command encountered an internal error: \`${error.message}\`\n\n**Note:** Our development team has been automatically notified.`)
                    );
            }

            if (interactionMock.replied) {
                await interactionMock.editReply({ components: [errContainer] }).catch(() => { });
            } else {
                await message.reply({ components: [errContainer], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
            }
        }
    },
};
