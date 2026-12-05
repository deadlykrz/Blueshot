const {
    Events,
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    disableValidators,
    ChannelSelectMenuBuilder,
    ChannelType,
    StringSelectMenuBuilder,
    PermissionFlagsBits
} = require('discord.js');

disableValidators();

const { buildPlayerContainer, formatTime } = require('../utils/playerUI');
const { buildHomeContainer, buildAllCommandsContainer, buildCategoryContainer, categories } = require('../utils/helpUI');
const { buildFilterContainer } = require('../utils/filterUI');
const YTVerifyUI = require('../utils/ytVerifyUI');
const Tesseract = require('tesseract.js');
const fetch = require('node-fetch');
const WelcomerUI = require('../utils/welcomerUI');
const db = require('../utils/database');
const AntiNuke = require('../utils/antinuke');
const AntiNukeUI = require('../utils/antinukeUI');
const BotInfoUI = require('../utils/botinfoUI');
const RoleUI = require('../utils/roleUI');
const AntiMod = require('../utils/automod');
const AntiModUI = require('../utils/automodUI');
const Premium = require('../utils/premium');
const NoPrefix = require('../utils/noprefix');
const cooldowns = new Map();

// Persistent Tesseract Worker for high-speed OCR
let tesseractWorker = null;
async function getOCRWorker() {
    if (tesseractWorker) return tesseractWorker;
    tesseractWorker = await Tesseract.createWorker('eng', 1, {
        logger: m => { /* console.log(m); */ },
        errorHandler: e => console.error('[TESSERACT WORKER ERROR]', e)
    });
    return tesseractWorker;
}

// Pre-initialize worker in the background
getOCRWorker().catch(err => console.error('[TESSERACT INIT ERROR]', err));


// Global storage for panel timers
const { resetPanelTimeout } = require('../utils/panelHandler');

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction) {
        const profile = db.get('bot_profiles', interaction.user.id, { rank: 'User' });
        interaction.isOwner = db.isDeveloper(interaction.user.id);
        if (interaction.isChatInputCommand()) {
            const command = interaction.client.commands.get(interaction.commandName);
            if (!command) return;

            // GLOBAL OWNER AND EXTRA OWNER BYPASS
            if (!interaction.isOwner && interaction.guild) {
                const isWhitelisted = AntiNuke.isWhitelisted(interaction.guild, interaction.user.id);

                // --- IGNORED CHANNEL CHECK ---
                const ignoredData = db.get('ignored_channels', interaction.guildId, { channels: [] });
                if (ignoredData.channels.includes(interaction.channelId)) {
                    const isOwner = interaction.user.id === interaction.guild.ownerId;
                    // Allow only owner/admin to run 'ignore' to undo the setting
                    if (interaction.commandName !== 'ignore' && !isOwner && !interaction.isOwner) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> Commands are disabled in this channel.'));
                        return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }
                }
                // -----------------------------

                if (!isWhitelisted && command.data.default_member_permissions) {
                    const perms = BigInt(command.data.default_member_permissions);
                    if (!interaction.member.permissions.has(perms) && interaction.user.id !== interaction.guild.ownerId && !interaction.isOwner) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> You do not have the required permissions to execute this command.'));
                        return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }
                }
            }

            // PREMIUM CHECK
            if (command.premium && !interaction.isOwner) {
                const Premium = require('../utils/premium');
                const isPremium = Premium.isPremiumGuild(interaction.guildId) || Premium.isPremiumUser(interaction.user.id);

                if (!isPremium) {
                    const { ContainerBuilder, TextDisplayBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags } = require('discord.js');
                    const premiumMsg = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`### <a:premium:1504245439967268965> Premium Feature`),
                            new TextDisplayBuilder().setContent(`The command \`/${interaction.commandName}\` is a **Premium Only** feature.\n\nEnjoy advanced security, music filters, and automated management by upgrading The Blueshot to Premium.`)
                        );

                    const row = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Get Premium').setStyle(ButtonStyle.Link).setURL('https://discord.gg/3HYkqmuVth'), // Updated support URL
                        new ButtonBuilder().setLabel('Premium Status').setCustomId('premium_status_check').setStyle(ButtonStyle.Secondary)
                    );

                    return interaction.reply({
                        components: [premiumMsg, row],
                        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
                    });
                }
            }

            // --- MUSIC COMMAND VC CHECK ---
            if (categories.Music.includes(interaction.commandName) && !interaction.isOwner) {
                if (!interaction.member?.voice?.channelId) {
                    const err = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **You must join a voice channel to use this.**')
                    );
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                if (interaction.guild.members.me.voice.channelId && interaction.member.voice.channelId !== interaction.guild.members.me.voice.channelId) {
                    const err = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **You must be in the same voice channel to use this.**')
                    );
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
            }

            // --- COOLDOWN SYSTEM (Prevent Rate Limits) ---
            if (!cooldowns.has(interaction.commandName)) {
                cooldowns.set(interaction.commandName, new Map());
            }

            const now = Date.now();
            const timestamps = cooldowns.get(interaction.commandName);
            let cooldownAmount = (command.cooldown || 3) * 1000;

            // Automatic category detection if no specific cooldown set
            if (!command.cooldown) {
                if (categories.Music.includes(interaction.commandName)) cooldownAmount = 3000;
                else if (categories.Moderation.includes(interaction.commandName)) cooldownAmount = 1500;
                else if (categories.Antinuke.includes(interaction.commandName)) cooldownAmount = 5000;
                else if (categories.Giveaway.includes(interaction.commandName)) cooldownAmount = 4000;
                else if (categories.Utility.includes(interaction.commandName)) cooldownAmount = 1000;
                else if (categories.Voice.includes(interaction.commandName)) cooldownAmount = 2000;
                else if (categories.Premium.includes(interaction.commandName)) cooldownAmount = 5000;
            }

            // Fetch user rank for scaling
            const userRank = profile.rank || 'User';
            const hierarchy = ['User', 'VIP', 'Staff', 'Admin', 'Developer', 'Owner'];
            const rankIndex = hierarchy.indexOf(userRank);

            // Scale cooldown based on rank
            if (rankIndex >= 5 || interaction.isOwner) cooldownAmount *= 0.2; // Dev/Owner: 80% Faster (e.g. 0.6s for music, 0.2s for utility)
            else if (rankIndex >= 3) cooldownAmount *= 0.5; // Admin/Manager: 50% Faster
            else if (rankIndex >= 1) cooldownAmount *= 0.8; // VIP/Staff: 20% Faster

            const isWhitelisted = AntiNuke.isWhitelisted(interaction.guild, interaction.user.id);

            if (timestamps.has(interaction.user.id) && cooldownAmount > 0) {
                const expirationTime = timestamps.get(interaction.user.id) + cooldownAmount;
                if (now < expirationTime) {
                    const timeLeft = ((expirationTime - now) / 1000).toFixed(1);

                    const cooldownMsg = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`### Slow Down!`),
                            new TextDisplayBuilder().setContent(`Please wait \`${timeLeft}s\` before using \`/${interaction.commandName}\` again.`)
                        );

                    return interaction.reply({
                        components: [cooldownMsg],
                        flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                    });
                }
            }

            if (cooldownAmount > 0) {
                timestamps.set(interaction.user.id, now);
                setTimeout(() => timestamps.delete(interaction.user.id), cooldownAmount);
            }
            // ----------------------------------------------

            try {
                await command.execute(interaction);
                // Check for reply with components to start inactivity timer
                const reply = await interaction.fetchReply().catch(() => null);
                if (reply && reply.components.length > 0) {
                    resetPanelTimeout({ message: reply, channel: interaction.channel });
                }
            } catch (error) {
                console.error(error);
                const { logToDevChannel } = require('../utils/logger');
                await logToDevChannel(interaction.client, 'error', { commandName: interaction.commandName, userTag: interaction.user.tag, userId: interaction.user.id, guildName: interaction.guild.name, guildId: interaction.guild.id, channelId: interaction.channelId, error });
                let err;
                if (error.message && error.message.includes('No nodes are available')) {
                    err = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Music Servers Offline**`),
                            new TextDisplayBuilder().setContent(`All music nodes are currently unavailable or restarting. Please try again in a few moments.`)
                        );
                } else {
                    err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1495411595856056480> Technical Error\nThis command encountered an internal error. Devs notified.`));
                }

                if (interaction.replied || interaction.deferred) await interaction.followUp({ components: [err], flags: MessageFlags.IsComponentsV2 });
                else await interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
            }
            return;
        }

        // --- COMPONENT INTERACTION AUTHENTICATION (USER LOCK) ---
        if (interaction.isButton() || interaction.isStringSelectMenu() || interaction.isUserSelectMenu() || interaction.isRoleSelectMenu() || interaction.isChannelSelectMenu()) {
            // SKIP TIMEOUT for persistent panels (Verification, Tickets, Music Player)
            const persistentPrefixes = ['ytverify_', 'ticket_', 'music_', 'verify_', 'nop_'];
            const isPersistent = persistentPrefixes.some(p => interaction.customId?.startsWith(p));

            if (!isPersistent) {
                resetPanelTimeout(interaction);
            }

            const isBotOwner = interaction.isOwner;
            const isGuildOwner = interaction.guild ? interaction.user.id === interaction.guild.ownerId : false;
            let requesterId = interaction.message.interactionMetadata?.userId || interaction.message.interaction?.user?.id;

            // --- PREFIX COMMAND & CHAINED INTERACTION FALLBACK ---
            // If requester is missing or is the bot (e.g. nested menus), follow the reference chain
            if (!requesterId || requesterId === interaction.client.user.id) {
                if (interaction.message.reference) {
                    const ref = await interaction.channel.messages.fetch(interaction.message.reference.messageId).catch(() => null);
                    if (ref) {
                        if (ref.author.id === interaction.client.user.id) {
                            // If the referenced message is also by the bot, check its metadata or follow its reference
                            requesterId = ref.interactionMetadata?.userId || ref.interaction?.user?.id;
                            if (!requesterId && ref.reference) {
                                const origin = await interaction.channel.messages.fetch(ref.reference.messageId).catch(() => null);
                                if (origin) requesterId = origin.author.id;
                            }
                        } else {
                            requesterId = ref.author.id;
                        }
                    }
                }
            }

            // Ensure we never lock a menu to the bot itself
            if (requesterId === interaction.client.user.id) requesterId = null;

            const isRequester = requesterId ? interaction.user.id === requesterId : true;

            if (!interaction.isOwner && !isGuildOwner && !isRequester) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### 🔒 Interaction Locked`),
                    new TextDisplayBuilder().setContent(`This menu belongs to <@${requesterId || 'another user'}>. Only the requester or server owners can interact with it.`)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }
        }

        if (interaction.isButton()) {
            if (interaction.customId.startsWith('show_avatar_') || interaction.customId.startsWith('show_banner_')) {
                const parts = interaction.customId.split('_');
                const type = parts[1]; // avatar or banner
                const category = parts[2]; // server or global
                const targetId = parts[3];

                const user = await interaction.client.users.fetch(targetId);
                const member = interaction.guild ? await interaction.guild.members.fetch(targetId).catch(() => null) : null;

                let url = null;
                let title = '';

                if (type === 'avatar') {
                    if (category === 'server') {
                        url = member ? member.displayAvatarURL({ size: 1024, forceStatic: false }) : user.displayAvatarURL({ size: 1024, forceStatic: false });
                    } else {
                        url = user.displayAvatarURL({ size: 1024, forceStatic: false });
                    }
                    title = `${user.username}'s ${category === 'server' ? 'Server' : 'Global'} Avatar`;
                } else if (type === 'banner') {
                    if (category === 'server') {
                        if (targetId === interaction.client.user.id) {
                            const identity = db.get('identity', interaction.guildId, { banner: null });
                            url = identity.banner || user.bannerURL({ size: 1024, forceStatic: false });
                        } else {
                            url = (member && member.banner) ? member.bannerURL({ size: 1024, forceStatic: false }) : user.bannerURL({ size: 1024, forceStatic: false });
                        }
                    } else {
                        await interaction.client.users.fetch(targetId, { force: true });
                        url = user.bannerURL({ size: 1024, forceStatic: false });
                    }
                    title = `${user.username}'s ${category === 'server' ? 'Server' : 'Global'} Banner`;
                }

                if (!url) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Error:** This ${type} asset could not be found.`));
                    return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                const actualExtension = url.includes('.gif') ? 'GIF' : url.includes('.webp') ? 'WEBP' : 'PNG';
                const requesterId = interaction.message.interactionMetadata?.userId || interaction.message.interaction?.user?.id;

                const container = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`))
                    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                    .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(url)))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`-# Format: **${actualExtension}** · Size: **1024px**`),
                        new TextDisplayBuilder().setContent(`-# Requested by <@${requesterId || interaction.user.id}>`)
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                    .addActionRowComponents(new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setLabel('Open in Browser').setURL(url).setStyle(ButtonStyle.Link),
                        new ButtonBuilder().setCustomId(`save_to_dm_${targetId}_${type}_${category}`).setLabel('Save to DM').setStyle(ButtonStyle.Secondary)
                    ));

                return await interaction.update({ components: [container], flags: MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId.startsWith('devlog_')) {
                if (!isBotOwner) {
                    const err = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### 🛡️ Developer Only`),
                        new TextDisplayBuilder().setContent(`Only the bot developer can interact with this panel.`)
                    );
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
                const globalSettings = db.get('logging', 'global', { dev: null, reports: null });

                if (interaction.customId === 'devlog_reset') {
                    db.set('logging', 'global', { dev: null, reports: null });
                    const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Global Logs Reset:** All developer logging channels have been cleared.`));
                    return await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'devlog_refresh') {
                    // Re-run the command logic to refresh
                    const loggingCmd = interaction.client.commands.get('logging');
                    // We need a mock interaction or just rebuild the container.
                    // Rebuilding is safer.
                    const con = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## 🛠️ Developer Logging Panel`),
                            new TextDisplayBuilder().setContent(
                                `Configure where global system events and bot reports are sent.\n\n` +
                                `• **Global Logs:** ${globalSettings.dev ? `<#${globalSettings.dev}>` : '`Not Set`'}\n` +
                                `• **Global Reports:** ${globalSettings.reports ? `<#${globalSettings.reports}>` : '`Not Set`'}`
                            )
                        )
                        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

                    const row1 = new ActionRowBuilder().addComponents(
                        new ChannelSelectMenuBuilder()
                            .setCustomId('devlog_select_global')
                            .setPlaceholder('Set Global Logs Channel (Errors/Usage)')
                            .setChannelTypes([ChannelType.GuildText])
                    );

                    const row2 = new ActionRowBuilder().addComponents(
                        new ChannelSelectMenuBuilder()
                            .setCustomId('devlog_select_reports')
                            .setPlaceholder('Set Global Bot Reports Channel')
                            .setChannelTypes([ChannelType.GuildText])
                    );

                    const row3 = new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('devlog_refresh').setLabel('Refresh Panel').setStyle(ButtonStyle.Primary),
                        new ButtonBuilder().setCustomId('devlog_reset').setLabel('Reset Global Logs').setStyle(ButtonStyle.Danger)
                    );

                    return await interaction.update({ components: [con, row1, row2, row3], flags: MessageFlags.IsComponentsV2 });
                }
            }

            if (interaction.customId.startsWith('save_to_dm_')) {
                const parts = interaction.customId.split('_');
                const targetId = parts[3];
                const type = parts[4]; // avatar, banner, icon
                const category = parts[5] || 'global';

                let url = null;
                let title = '';

                try {
                    if (type === 'avatar') {
                        const user = await interaction.client.users.fetch(targetId);
                        const member = interaction.guild ? await interaction.guild.members.fetch(targetId).catch(() => null) : null;
                        url = (category === 'server' && member) ? member.displayAvatarURL({ size: 1024, forceStatic: false }) : user.displayAvatarURL({ size: 1024, forceStatic: false });
                        title = `${user.username}'s ${category === 'server' ? 'Server' : 'Global'} Avatar`;
                    } else if (type === 'banner') {
                        const user = await interaction.client.users.fetch(targetId, { force: true });
                        if (category === 'server') {
                            if (targetId === interaction.client.user.id) {
                                const identity = db.get('identity', interaction.guildId, { banner: null });
                                url = identity.banner || user.bannerURL({ size: 1024, forceStatic: false });
                            } else {
                                const member = interaction.guild ? await interaction.guild.members.fetch(targetId).catch(() => null) : null;
                                url = (member && member.banner) ? member.bannerURL({ size: 1024, forceStatic: false }) : user.bannerURL({ size: 1024, forceStatic: false });
                            }
                        } else {
                            url = user.bannerURL({ size: 1024, forceStatic: false });
                        }
                        title = `${user.username}'s ${category === 'server' ? 'Server' : 'Global'} Banner`;
                    } else if (type === 'icon') {
                        const guild = interaction.client.guilds.cache.get(targetId) || interaction.guild;
                        url = guild.iconURL({ size: 1024, extension: 'png' });
                        title = `${guild.name}'s Icon`;
                    }

                    if (!url) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Error:** This ${type} asset could not be found.`));
                        return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }

                    const requesterId = interaction.message.interactionMetadata?.userId || interaction.message.interaction?.user?.id;

                    // --- PREPARE UI UPDATES (FAST RESPONSE) ---
                    const updatedOriginal = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`))
                        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(url)))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`-# Format: **PNG** · Size: **1024px**`),
                            new TextDisplayBuilder().setContent(`-# Requested by <@${requesterId || interaction.user.id}>`)
                        )
                        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                        .addActionRowComponents(new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setLabel('Open in Browser').setURL(url).setStyle(ButtonStyle.Link).setDisabled(true),
                            new ButtonBuilder().setCustomId('saved_to_dm_msg').setLabel('Saved to DMs').setStyle(ButtonStyle.Secondary).setDisabled(true)
                        ));

                    // Instant UI feedback: Disable buttons
                    await interaction.update({ components: [updatedOriginal], flags: MessageFlags.IsComponentsV2 });

                    // --- BACKGROUND: SEND DM ---
                    const dmContainer = new ContainerBuilder()
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}`))
                        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                        .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(url)))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`-# Format: **PNG** · Size: **1024px**`),
                            new TextDisplayBuilder().setContent(`-# Saved from **${interaction.guild ? interaction.guild.name : 'Unknown Server'}**`)
                        )
                        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                        .addActionRowComponents(new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setLabel('Open in Browser').setURL(url).setStyle(ButtonStyle.Link)
                        ));

                    try {
                        await interaction.user.send({ components: [dmContainer], flags: MessageFlags.IsComponentsV2 });
                        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:TickYes:1497176197879169145> **Assets Saved:** Check your Direct Messages!'));
                        await interaction.followUp({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    } catch (dmErr) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **DM Failed:** I couldn't message you. Please check your privacy settings.`));
                        await interaction.followUp({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }
                } catch (e) {
                    console.error('[SAVE TO DM ERROR]', e);
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Technical Error:** ${e.message}`));
                    if (interaction.replied || interaction.deferred) await interaction.followUp({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    else await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }
                return;
            }
            if (interaction.customId === 'rr_setup_start') {
                const { setRRState } = require('../utils/rrState');
                setRRState(interaction.user.id, { guildId: interaction.guildId, step: 'channel', channelId: interaction.channelId, data: { reactions: [] } });

                const con = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### 📍 Step 1: Target Channel`),
                        new TextDisplayBuilder().setContent(`Please mention the channel where you want the reaction role embed to be sent (e.g., #roles).\n\n-# Type **cancel** to stop the setup.`)
                    );
                return interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'rr_setup_cancel') {
                const { removeRRState } = require('../utils/rrState');
                removeRRState(interaction.user.id);
                const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Setup Cancelled.**`));
                return interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'help_home') return await interaction.update({ components: [buildHomeContainer(interaction.guildId, interaction.client)], flags: MessageFlags.IsComponentsV2 });

            if (interaction.customId.startsWith('help_cat_page_')) {
                const p = db.get('prefixes', interaction.guildId, { prefix: process.env.PREFIX || '?' });
                const parts = interaction.customId.split('_');
                const page = parseInt(parts.pop());
                const category = parts.slice(3).join('_');
                return await interaction.update({ components: [buildCategoryContainer(category, p.prefix, interaction.client, page, interaction.user, interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
            }

            // --- ROLE MANAGEMENT HANDLERS ---
            if (interaction.customId === 'role_home') return await interaction.update({ components: [RoleUI.buildRoleMainMenu()], flags: MessageFlags.IsComponentsV2 });
            if (interaction.customId === 'role_menu_add' || interaction.customId === 'role_menu_remove') {
                const action = interaction.customId.split('_').pop();
                return await interaction.update({ components: [RoleUI.buildRoleTypeSelection(action)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId.startsWith('role_confirm_')) {
                const parts = interaction.customId.split('_');
                const action = parts[2]; const type = parts[3]; const roleId = parts[4]; const targetUserId = parts[5] || null;
                const role = interaction.guild.roles.cache.get(roleId);

                if (!role || role.position >= interaction.guild.members.me.roles.highest.position) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Error:** Role invalid or higher than my position.'));
                    return interaction.update({ components: [err], flags: MessageFlags.IsComponentsV2 });
                }

                const procMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`🔄 **Processing:** ${action === 'add' ? 'Assigning' : 'Removing'} \`${role.name}\`...`));
                await interaction.update({ components: [procMsg], flags: MessageFlags.IsComponentsV2 });

                if (type === 'user' && targetUserId) {

                    const member = await interaction.guild.members.fetch(targetUserId).catch(() => null);
                    if (member) {
                        if (action === 'add') await member.roles.add(role).catch(() => { }); else await member.roles.remove(role).catch(() => { });
                        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Success:** Updated roles for <@${targetUserId}>.`));
                        return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
                    }
                } else {
                    const members = await interaction.guild.members.fetch();
                    let count = 0;
                    for (const member of members.values()) {

                        if (type === 'humans' && member.user.bot) continue;
                        if (type === 'bots' && !member.user.bot) continue;
                        const has = member.roles.cache.has(roleId);
                        if (action === 'add' && !has) { await member.roles.add(role).catch(() => { }); count++; }
                        else if (action === 'remove' && has) { await member.roles.remove(role).catch(() => { }); count++; }
                        if (count > 0 && count % 20 === 0) await new Promise(r => setTimeout(r, 1000));
                    }
                    const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Success:** ${action === 'add' ? 'Added' : 'Removed'} \`${role.name}\` for \`${count}\` members.`));
                    return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
                }
            }

            if (interaction.customId.startsWith('botinfo_')) {
                if (!interaction.client.ownerUser && process.env.OWNER_ID) interaction.client.ownerUser = await interaction.client.users.fetch(process.env.OWNER_ID).catch(() => null);
                let con = null;
                if (interaction.customId === 'botinfo_general') con = BotInfoUI.buildGeneralInfo(interaction.client, interaction.guildId);
                else if (interaction.customId === 'botinfo_system') con = BotInfoUI.buildSystemStats(interaction.client);
                else if (interaction.customId === 'botinfo_performance') con = await BotInfoUI.buildPerformance(interaction.client);
                if (con) return await interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            // --- STEAL BUTTON HANDLERS ---
            if (interaction.customId.startsWith('steal_add_')) {
                if (!interaction.member.permissions.has('ManageGuildExpressions')) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Access Denied**\nYou need `Manage Emojis and Stickers` permission to perform this action.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                const parts = interaction.customId.split('_');
                const targetType = parts[2]; // emoji or sticker
                const assetId = parts[3];

                const waitMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:loader:1497177209457082388> **Processing:** Downloading and adding asset to server...`));
                await interaction.reply({ components: [waitMsg], flags: MessageFlags.IsComponentsV2 });

                try {
                    if (targetType === 'emoji') {
                        const isAnimated = parts[4] === 'a';
                        const assetName = parts.slice(5).join('_');

                        const urlsToTry = isAnimated
                            ? [
                                `https://cdn.discordapp.com/emojis/${assetId}.gif`,
                                `https://cdn.discordapp.com/emojis/${assetId}.png`,
                                `https://cdn.discordapp.com/emojis/${assetId}.webp?size=128`,
                            ]
                            : [
                                `https://cdn.discordapp.com/emojis/${assetId}.png`,
                                `https://cdn.discordapp.com/emojis/${assetId}.webp?size=128`,
                                `https://cdn.discordapp.com/emojis/${assetId}.gif`,
                            ];

                        let buffer = null;
                        for (const url of urlsToTry) {
                            try {
                                const res = await fetch(url);
                                if (res.ok) { buffer = await res.buffer(); break; }
                            } catch { /* try next format */ }
                        }

                        if (!buffer) {
                            const errorCon = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1495411595856056480> Failed to Load Emoji\nCould not download the emoji from Discord's CDN. It may be unavailable or inaccessible.`));
                            return await interaction.editReply({ components: [errorCon] });
                        }

                        const emoji = await interaction.guild.emojis.create({ attachment: buffer, name: assetName });
                        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Emoji Added:** Successfully created ${emoji} as \`:${assetName}:\`.`));
                        return await interaction.editReply({ components: [success] });

                    } else {
                        const assetName = parts.slice(4).join('_');
                        const urlsToTry = [
                            `https://cdn.discordapp.com/stickers/${assetId}.png`,
                            `https://cdn.discordapp.com/stickers/${assetId}.gif`,
                            `https://media.discordapp.net/stickers/${assetId}.png`,
                        ];

                        let buffer = null;
                        for (const url of urlsToTry) {
                            try {
                                const res = await fetch(url);
                                if (res.ok) { buffer = await res.buffer(); break; }
                            } catch { /* try next format */ }
                        }

                        if (!buffer) {
                            const errorCon = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1495411595856056480> Failed to Load Sticker\nCould not download the sticker from Discord's CDN. It may be unavailable or inaccessible.`));
                            return await interaction.editReply({ components: [errorCon] });
                        }

                        const sticker = await interaction.guild.stickers.create({ file: buffer, name: assetName, tags: assetName.slice(0, 200) });
                        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Sticker Added:** Successfully created \`${sticker.name}\` sticker.`));
                        return await interaction.editReply({ components: [success] });
                    }
                } catch (err) {
                    console.error('[STEAL] Error:', err);
                    const msg = err.code === 30008 ? 'This server has reached the maximum emoji slots.'
                        : err.code === 30039 ? 'This server has reached the maximum sticker slots.'
                            : err.code === 50035 ? 'Invalid asset — the file may be too large, corrupted, or an unsupported format.'
                                : err.message;
                    const errorCon = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1495411595856056480> Operation Failed\n${msg}`));
                    return await interaction.editReply({ components: [errorCon] });
                }
            }

            const player = interaction.guild ? interaction.client.poru.players.get(interaction.guild.id) : null;
            if (interaction.customId.startsWith('music_') || interaction.customId.startsWith('nop_music_')) {
                const actionId = interaction.customId.replace('nop_', ''); // Normalize to music_... for the switch case
                if (!player) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> No active player.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                const isBotOwner = interaction.isOwner;

                if (!isBotOwner) {
                    if (!interaction.member?.voice?.channelId) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **You must join a voice channel to use this.**'));
                        return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    }

                    if (interaction.member.voice.channelId !== interaction.guild.members.me.voice.channelId) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **You must be in the same voice channel to use this.**'));
                        return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    }
                }

                switch (actionId) {
                    case 'music_toggle_pause':
                        const pauseRes = !player.isPaused;
                        player.pause(pauseRes);
                        await updatePlayerUI(interaction, player, pauseRes);
                        if (interaction.client.voiceHealth?.updateVoiceStatus) interaction.client.voiceHealth.updateVoiceStatus(player, pauseRes);
                        await interaction.followUp({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(pauseRes ? '<:blue_pause:1489688621492473886> Player paused.' : '<:blue_play:1489688516844720199> Player resumed.'))],
                            flags: MessageFlags.IsComponentsV2
                        }).catch(() => { });
                        break;
                    case 'music_stop':
                        player.destroy();
                        await interaction.reply({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:stop:1489692167885684808> Stopped playback and cleared queue.'))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_skip':
                        player.skip();
                        await interaction.reply({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:cy_forward:1489689148989378743> Track skipped.'))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_prev':
                        player.previous();
                        await interaction.reply({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:cy_backword:1489823968574570570> Playing previous track.'))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_loop':
                        const mode = player.loop === 'NONE' ? 'TRACK' : player.loop === 'TRACK' ? 'QUEUE' : 'NONE';
                        player.setLoop(mode);
                        await updatePlayerUI(interaction, player);
                        await interaction.followUp({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:loop:1489838182517313648> Loop mode set to: **${mode}**`))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_shuffle':
                        player.queue.shuffle();
                        await interaction.reply({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('🔀 Queue shuffled successfully.'))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_autoplay':
                        player.data.autoplayEnabled = !player.data.autoplayEnabled;
                        await updatePlayerUI(interaction, player);
                        await interaction.followUp({
                            components: [
                                new ContainerBuilder().addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`### <:Autoplay:1489838681614192780> Autoplay Updated`),
                                    new TextDisplayBuilder().setContent(`Autoplay is now **${player.data.autoplayEnabled ? 'Enabled' : 'Disabled'}**. ${player.data.autoplayEnabled ? '\nNext tracks will be automatically added from recommendations.' : ''}`)
                                )
                            ],
                            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                        break;
                    case 'music_add_upcoming':
                        player.autoplay();
                        await interaction.reply({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:TickYes:1497176197879169145> **Upcoming Added:** Added the next recommended track to the queue.'))],
                            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                        break;
                    case 'music_vol_up':
                        const vup = Math.min(player.volume + 10, 150);
                        player.setVolume(vup);
                        await updatePlayerUI(interaction, player);
                        await interaction.followUp({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:volume:1489690318835028113> Volume increased to **${vup}%**`))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_vol_down':
                        const vdw = Math.max(player.volume - 10, 0);
                        player.setVolume(vdw);
                        await updatePlayerUI(interaction, player);
                        await interaction.followUp({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:volume_down:1489698152654049320> Volume decreased to **${vdw}%**`))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_like':
                        if (!player || !player.currentTrack) {
                            await interaction.reply({
                                components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Nothing is playing!**`))],
                                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                            });
                            break;
                        }
                        const likeTrack = player.currentTrack;
                        const userLikedSongs = interaction.client.db.get('liked_songs', interaction.user.id, []);

                        const alreadyLiked = userLikedSongs.some(t => (t.info.uri === likeTrack.info.uri || t.info.identifier === likeTrack.info.identifier));

                        if (alreadyLiked) {
                            await interaction.reply({
                                components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **You have already liked this song!**`))],
                                flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                            });
                            break;
                        }

                        userLikedSongs.push(likeTrack);
                        if (userLikedSongs.length > 100) userLikedSongs.shift();
                        interaction.client.db.set('liked_songs', interaction.user.id, userLikedSongs);

                        await interaction.reply({
                            components: [
                                new ContainerBuilder()
                                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <a:heart_blue:1489989276614525028> Added to Liked Songs`))
                                    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                                    .addTextDisplayComponents(
                                        new TextDisplayBuilder().setContent(`> **${likeTrack.info.title}**\n> -# Saved to your personal library`)
                                    )
                            ],
                            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral
                        });
                        break;
                    case 'music_seek_forward':
                        player.seek(Math.min(player.position + 30000, player.currentTrack.info.length));
                        await updatePlayerUI(interaction, player);
                        await interaction.followUp({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:cy_forward:1489689148989378743> Seeked forward 30 seconds.'))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_seek_back':
                        player.seek(Math.max(player.position - 30000, 0));
                        await updatePlayerUI(interaction, player);
                        await interaction.followUp({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:cy_backword:1489823968574570570> Seeked backward 30 seconds.'))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_queue':
                        const ql = player.queue.length > 0 ? player.queue.map((t, i) => `${i + 1}. ${t.info.title}`).slice(0, 10).join('\n') : 'The queue is currently empty.';
                        await interaction.reply({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:queue:1489984938752217209> Upcoming Tracks\n${ql}${player.queue.length > 10 ? `\n*...and ${player.queue.length - 10} more*` : ''}`))],
                            flags: MessageFlags.IsComponentsV2
                        });
                        break;
                    case 'music_filters':
                        player.data.currentMenu = 'filters';
                        await interaction.update({ components: [buildFilterContainer()], flags: MessageFlags.IsComponentsV2 });
                        break;
                    case 'music_filter_back':
                        player.data.currentMenu = 'player';
                        await updatePlayerUI(interaction, player);
                        break;
                }
            }

            if (interaction.customId.startsWith('antinuke_') || interaction.customId.startsWith('wlcmd_')) {
                if (!AntiNuke.isSecurityUser(interaction.guild, interaction.user.id)) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Access Denied**\nOnly the Server Owner, Bot Developer, or Antinuke Extra Owners can manage security settings.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
                const settings = AntiNuke.getSettings(interaction.guildId);
                const isMainOwner = interaction.guild ? (interaction.user.id === interaction.guild.ownerId || interaction.isOwner) : interaction.isOwner;
                let con = null;
                const isStandalone = interaction.customId.startsWith('wlcmd_');
                const actionId = interaction.customId.replace('wlcmd_', 'antinuke_');

                if (actionId === 'antinuke_panel_enable') {
                    settings.enabled = true;
                    AntiNuke.saveSettings(interaction.guildId, settings);
                    con = AntiNukeUI.buildDashboardContainer(interaction.guild, settings);
                    // Immediate snapshot on activation
                    require('../utils/backup').createSnapshot(interaction.guild).catch(() => { });
                }
                else if (actionId === 'antinuke_panel_disable') { settings.enabled = false; AntiNuke.saveSettings(interaction.guildId, settings); con = AntiNukeUI.buildDashboardContainer(interaction.guild, settings); }
                else if (actionId === 'antinuke_panel_recovery') {
                    const s = AntiNuke.getSettings(interaction.guildId);
                    s.recovery = !s.recovery;
                    AntiNuke.saveSettings(interaction.guildId, s);
                    return await interaction.update({ components: [AntiNukeUI.buildDashboardContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
                }
                else if (actionId === 'antinuke_panel_panic_on') { settings.panic = true; AntiNuke.saveSettings(interaction.guildId, settings); con = AntiNukeUI.buildDashboardContainer(interaction.guild, settings); }
                else if (actionId === 'antinuke_panel_panic_off') { settings.panic = false; AntiNuke.saveSettings(interaction.guildId, settings); con = AntiNukeUI.buildDashboardContainer(interaction.guild, settings); }
                else if (actionId === 'antinuke_panel_home' || actionId === 'antinuke_panel_back') con = AntiNukeUI.buildDashboardContainer(interaction.guild, settings);
                else if (actionId === 'antinuke_panel_whitelist') con = AntiNukeUI.buildWhitelistContainer(interaction.guild, settings);
                else if (actionId === 'antinuke_panel_extraowners') {
                    if (!isMainOwner) {
                        return interaction.reply({
                            components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Unauthorized.** Only the real **Server Owner** or **Bot Developer** can manage Extra Owners.'))],
                            flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
                        });
                    }
                    con = AntiNukeUI.buildExtraOwnersContainer(interaction.guild, settings);
                }
                else if (actionId === 'antinuke_panel_modules') con = AntiNukeUI.buildModulesContainer(interaction.guild, settings);
                else if (actionId === 'antinuke_panel_logs') con = AntiNukeUI.buildLogsContainer(interaction.guild, settings);
                else if (actionId === 'antinuke_panel_punishment') con = AntiNukeUI.buildPunishmentContainer(interaction.guild, settings);
                else if (actionId.startsWith('antinuke_user_trustall_')) {
                    const uid = actionId.split('_').pop();
                    const perms = {};
                    Object.keys(settings.protections || { anti_ban: true, anti_unban: true, anti_kick: true, anti_bot: true, channel_protection: true, role_protection: true, member_update: true, emoji_sticker: true, guild_settings: true, webhook_security: true, automod_protection: true, guild_events: true, thread_protection: true, invite_protection: true, everyone_ping: true, member_prune: true }).forEach(k => perms[k] = true);
                    AntiNuke.saveWhitelistUser(interaction.guildId, uid, perms);
                    con = AntiNukeUI.buildUserConfigContainer(uid, perms, isStandalone);
                }
                else if (actionId.startsWith('antinuke_user_clearall_')) {
                    const uid = actionId.split('_').pop();
                    const perms = {};
                    Object.keys(settings.protections || { anti_ban: true, anti_unban: true, anti_kick: true, anti_bot: true, channel_protection: true, role_protection: true, member_update: true, emoji_sticker: true, guild_settings: true, webhook_security: true, automod_protection: true, guild_events: true, thread_protection: true, invite_protection: true, everyone_ping: true, member_prune: true }).forEach(k => perms[k] = false);
                    AntiNuke.saveWhitelistUser(interaction.guildId, uid, perms);
                    con = AntiNukeUI.buildUserConfigContainer(uid, perms, isStandalone);
                }
                else if (actionId.startsWith('antinuke_user_remove_')) {
                    const uid = actionId.split('_').pop();
                    if (settings.whitelists) delete settings.whitelists[uid];
                    if (settings.whitelist) settings.whitelist = settings.whitelist.filter(id => id !== uid);
                    AntiNuke.saveSettings(interaction.guildId, settings);
                    if (isStandalone) {
                        con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **User <@${uid}> has been completely removed from the whitelist.**`));
                    } else {
                        con = AntiNukeUI.buildWhitelistContainer(interaction.guild, settings);
                    }
                }
                else if (actionId.startsWith('antinuke_user_perm_btn_')) {
                    const parts = actionId.split('_');
                    const perm = parts.pop();
                    const uid = parts.pop();
                    settings.whitelists[uid][perm] = !settings.whitelists[uid][perm];
                    AntiNuke.saveSettings(interaction.guildId, settings);
                    con = AntiNukeUI.buildUserConfigContainer(uid, settings.whitelists[uid], isStandalone);
                }
                else if (actionId.startsWith('antinuke_user_perm_more_')) {
                    const uid = actionId.split('_').pop();
                    con = AntiNukeUI.buildUserConfigMoreContainer(uid, settings.whitelists[uid], isStandalone);
                }
                else if (actionId.startsWith('antinuke_user_perm_back_')) {
                    const uid = actionId.split('_').pop();
                    con = AntiNukeUI.buildUserConfigContainer(uid, settings.whitelists[uid], isStandalone);
                }
                else if (actionId.startsWith('antinuke_extraowner_remove_btn_')) {
                    const uid = actionId.split('_').pop();
                    settings.extraowners = (settings.extraowners || []).filter(id => id !== uid);
                    AntiNuke.saveSettings(interaction.guildId, settings);
                    con = AntiNukeUI.buildExtraOwnersContainer(interaction.guild, settings);
                }
                if (con) return await interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            // --- AUTOMOD BUTTON HANDLERS ---
            if (interaction.customId.startsWith('automod_')) {
                if (!AntiNuke.isSecurityUser(interaction.guild, interaction.user.id)) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Access Denied**\nOnly the Server Owner, Bot Developer, or Antinuke Extra Owners can manage Automod settings.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                const settings = AntiMod.getSettings(interaction.guildId);
                let con = null;

                if (interaction.customId === 'automod_panel_enable') { settings.enabled = true; AntiMod.saveSettings(interaction.guildId, settings); con = AntiModUI.buildAutomodDashboard(interaction.guild, settings); }
                else if (interaction.customId === 'automod_panel_disable') { settings.enabled = false; AntiMod.saveSettings(interaction.guildId, settings); con = AntiModUI.buildAutomodDashboard(interaction.guild, settings); }
                else if (interaction.customId === 'automod_panel_enable_all') { Object.keys(settings.protections).forEach(k => settings.protections[k] = true); AntiMod.saveSettings(interaction.guildId, settings); con = AntiModUI.buildModulesContainer(interaction.guild, settings); }
                else if (interaction.customId === 'automod_panel_back') { con = AntiModUI.buildAutomodDashboard(interaction.guild, settings); }
                else if (interaction.customId === 'automod_panel_modules') { con = AntiModUI.buildModulesContainer(interaction.guild, settings); }
                else if (interaction.customId === 'automod_panel_whitelist') { con = AntiModUI.buildWhitelistContainer(interaction.guild, settings); }
                else if (interaction.customId === 'automod_panel_punishment') { con = AntiModUI.buildPunishmentContainer(settings); }
                else if (interaction.customId === 'automod_panel_thresholds') { con = AntiModUI.buildThresholdsContainer(settings); }
                else if (interaction.customId === 'automod_panel_blacklist') { con = AntiModUI.buildBlacklistContainer(interaction.guild, settings); }
                else if (interaction.customId === 'automod_panel_blacklist_add') {
                    AntiMod.setSetupState(interaction.user.id, { guildId: interaction.guildId, field: 'add_word', channelId: interaction.channelId });
                    return await interaction.reply({
                        content: `📝 **Configuring Blacklist:**\n> Please type the word you want to **add** to the blacklist in this channel.\n> Type \`cancel\` to abort. The bot will automatically clean up your message.`,
                        flags: MessageFlags.Ephemeral
                    });
                }
                else if (interaction.customId === 'automod_panel_blacklist_remove') {
                    AntiMod.setSetupState(interaction.user.id, { guildId: interaction.guildId, field: 'remove_word', channelId: interaction.channelId });
                    return await interaction.reply({
                        content: `📝 **Configuring Blacklist:**\n> Please type the word you want to **remove** from the blacklist in this channel.\n> Type \`cancel\` to abort. The bot will automatically clean up your message.`,
                        flags: MessageFlags.Ephemeral
                    });
                }
                else if (interaction.customId === 'automod_panel_blacklist_clear') {
                    settings.blacklistWords = [];
                    AntiMod.saveSettings(interaction.guildId, settings);
                    con = AntiModUI.buildBlacklistContainer(interaction.guild, settings);
                }
                else if (interaction.customId === 'automod_threshold_mention_inc') {
                    settings.mentionLimit = (settings.mentionLimit || 5) + 1;
                    AntiMod.saveSettings(interaction.guildId, settings);
                    con = AntiModUI.buildThresholdsContainer(settings);
                }
                else if (interaction.customId === 'automod_threshold_mention_dec') {
                    settings.mentionLimit = Math.max(1, (settings.mentionLimit || 5) - 1);
                    AntiMod.saveSettings(interaction.guildId, settings);
                    con = AntiModUI.buildThresholdsContainer(settings);
                }
                else if (interaction.customId === 'automod_cancel') { return interaction.message.delete().catch(() => { }); }

                if (con) return await interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'reset_log_message_join') {
                const settings = db.get('invite-logs', interaction.guildId, { joinChannel: null, joinType: 'CV2', joinMessage: null });
                settings.joinMessage = null;
                settings.joinType = 'CV2';
                db.set('invite-logs', interaction.guildId, settings);

                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Join log message has been reset to default.**`));
                return interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'reset_log_message_leave') {
                const settings = db.get('invite-logs', interaction.guildId, { leaveChannel: null, leaveType: 'CV2', leaveMessage: null });
                settings.leaveMessage = null;
                settings.leaveType = 'CV2';
                db.set('invite-logs', interaction.guildId, settings);

                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Leave log message has been reset to default.**`));
                return interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'premium_status_check') {
                const Premium = require('../utils/premium');
                const NoPrefix = require('../utils/noprefix');
                const db = require('../utils/database');

                const guildPremium = Premium.getGuildStatus(interaction.guildId);
                const userPremium = Premium.getUserStatus(interaction.user.id);
                const npData = NoPrefix.getData(interaction.user.id);
                const isDev = db.isDeveloper(interaction.user.id);

                const statusPayload = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## <:feather:1500912679487799519> The Blueshot Status\n` +
                                    `**<a:blackdot:1500917796140351578> Subscription Details:**\n` +
                                    `› **Server Premium**\n` +
                                    `└ ${guildPremium ? `Active (Expires: ${guildPremium.expiry === -1 ? '**Lifetime**' : `<t:${Math.floor(guildPremium.expiry / 1000)}:R>`})` : 'Not Active'}\n\n` +
                                    `› **User Premium**\n` +
                                    `└ ${userPremium ? `Active (Expires: ${userPremium.expiry === -1 ? '**Lifetime**' : `<t:${Math.floor(userPremium.expiry / 1000)}:R>`})` : 'Not Active'}\n\n` +
                                    `› **No-Prefix Access**\n` +
                                    `└ ${isDev ? '**Lifetime** (Developer Bypass)' : npData ? `Authorized (Expires: ${npData.expiry === -1 ? '**Lifetime**' : `<t:${Math.floor(npData.expiry / 1000)}:R>`})` : 'Not Authorized'}`
                                )
                            )
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.user.displayAvatarURL({ extension: 'png', size: 1024 })))
                    );

                const buttons = [];
                if (!guildPremium || !userPremium) {
                    buttons.push(new ButtonBuilder().setLabel('Get Premium').setStyle(ButtonStyle.Link).setURL('https://discord.gg/3HYkqmuVth'));
                }
                buttons.push(new ButtonBuilder().setCustomId('premium_status_check').setLabel('Refresh Status').setStyle(ButtonStyle.Secondary));

                statusPayload.addActionRowComponents(new ActionRowBuilder().addComponents(buttons));

                return interaction.update({ components: [statusPayload], flags: MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'np_status_check') {
                const NoPrefix = require('../utils/noprefix');
                const Premium = require('../utils/premium');
                const db = require('../utils/database');

                const guildPremium = Premium.getGuildStatus(interaction.guildId);
                const userPremium = Premium.getUserStatus(interaction.user.id);
                const npData = NoPrefix.getData(interaction.user.id);
                const isDev = db.isDeveloper(interaction.user.id);

                let statusText = isDev ? '**Lifetime** (Developer Bypass)' : 'Not Authorized';
                if (userPremium) statusText = `Authorized (Included with Premium)`;
                else if (npData) statusText = `Authorized (Expires: ${npData.expiry === -1 ? '**Lifetime**' : `<t:${Math.floor(npData.expiry / 1000)}:R>`})`;

                const con = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## <:feather:1500912679487799519> No-Prefix Status\n` +
                                    `› **Global Access**\n` +
                                    `└ ${statusText}\n\n` +
                                    `› **Identity Verified**\n` +
                                    `└ **${interaction.user.tag}** (\`${interaction.user.id}\`)`
                                )
                            )
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.user.displayAvatarURL({ extension: 'png', size: 1024 })))
                    )
                    .addActionRowComponents(
                        new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setCustomId('np_status_check').setLabel('Refresh Status').setStyle(ButtonStyle.Secondary)
                        )
                    );

                return interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            // --- NO PREFIX (NP) HANDLERS ---
            if (interaction.customId.startsWith('np_')) {
                if (!db.isAdminOrHigher(interaction.user.id)) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> Only **Bot Admins** or **Developers** can manage No-Prefix.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                if (interaction.customId === 'np_cancel') {
                    const cancelCon = new ContainerBuilder()
                        .addSectionComponents(
                            new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(
                                        `## <:sym_crossCyan:1495411595856056480> ACTION CANCELLED\n` +
                                        `› **Status:** Operation Aborted\n` +
                                        `└ No changes have been made to the registry.`
                                    )
                                )
                        );
                    return interaction.update({ components: [cancelCon], flags: MessageFlags.IsComponentsV2 });
                }

                const NoPrefix = require('../utils/noprefix');
                const parts = interaction.customId.split('_');
                const durationType = parts[2]; // 1, 7, 30, or life
                const targetId = parts[3];

                if (NoPrefix.isNoPrefix(targetId)) {
                    const targetUser = await interaction.client.users.fetch(targetId).catch(() => null);
                    const con = new ContainerBuilder()
                        .addSectionComponents(
                            new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(
                                        `## <a:premium:1504245439967268965> Update Blocked\n` +
                                        `› **Reason:** Existing Authorization\n` +
                                        `└ <@${targetId}> is already on the whitelist.\n\n` +
                                        `*To modify their duration, please revoke their current access first.*`
                                    )
                                )
                                .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetUser?.displayAvatarURL({ extension: 'png', size: 1024 }) || interaction.client.user.displayAvatarURL()))
                        );
                    return interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
                }

                let days = -1;
                if (durationType === '1') days = 1;
                else if (durationType === '7') days = 7;
                else if (durationType === '30') days = 30;
                else if (durationType === 'life') days = -1;

                const targetUser = await interaction.client.users.fetch(targetId).catch(() => null);
                NoPrefix.addUser(targetId, days);
                const success = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## <:feather:1500912679487799519> No-Prefix Granted` +
                                    `**<a:blackdot:1500917796140351578> No_prefix Status:**\n` +
                                    `› **Target Identity**\n` +
                                    `└ <@${targetId}>\n\n` +
                                    `› **Access Duration**\n` +
                                    `└ ${days === -1 ? '**Lifetime**' : `${days} Days`}`
                                )
                            )
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetUser?.displayAvatarURL({ extension: 'png', size: 1024 }) || interaction.client.user.displayAvatarURL()))
                    );
                return interaction.update({ components: [success], flags: MessageFlags.IsComponentsV2 });
            }

            // --- SLIST HANDLERS ---
            if (interaction.customId.startsWith('slist_')) {
                const parts = interaction.customId.split('_');
                const action = parts[1]; // prev, next, page
                if (action === 'page') return interaction.deferUpdate().catch(() => { });

                const db = require('../utils/database');
                if (!db.isAdminOrHigher(interaction.user.id)) return interaction.reply({ content: 'Access Denied.', ephemeral: true });

                const currentPage = parseInt(parts[2]);
                let newPage = currentPage;
                if (action === 'prev') newPage = currentPage - 1;
                else if (action === 'next') newPage = currentPage + 1;

                const guilds = interaction.client.slistCache?.get(interaction.user.id);
                if (!guilds) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Session Expired.** Please run `/slist` again.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                const slistCmd = require('../commands/slist.js');
                const payload = slistCmd.generatePage(guilds, newPage);
                return interaction.update(payload);
            }

            // --- NO-PREFIX LIST HANDLERS ---
            if (interaction.customId.startsWith('nplist_')) {
                if (!db.isAdminOrHigher(interaction.user.id)) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Access Denied.** Only Bot Admins or Developers can use this command.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                const parts = interaction.customId.split('_');
                const action = parts[1];
                const currentPage = parseInt(parts[2]);
                let newPage = currentPage;

                if (action === 'prev') newPage = currentPage - 1;
                else if (action === 'next') newPage = currentPage + 1;

                const payload = await require('../commands/noprefix.js').generateListPage(newPage, interaction.client);
                return interaction.update(payload);
            }

            // --- PREMIUM LIST HANDLERS ---
            if (interaction.customId.startsWith('premium_list_')) {
                if (!db.isAdminOrHigher(interaction.user.id)) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Access Denied.** Only Bot Admins or Developers can use this command.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                const parts = interaction.customId.split('_');
                const type = parts[2];

                if (type === 'switch') {
                    const targetType = parts[3];
                    const payload = await require('../commands/premium.js').generateListPage(targetType, 1, interaction.client);
                    return interaction.update(payload);
                } else {
                    const action = parts[3];
                    let currentPage = parseInt(parts[4]);
                    if (action === 'prev') currentPage--;
                    if (action === 'next') currentPage++;

                    const payload = await require('../commands/premium.js').generateListPage(type, currentPage, interaction.client);
                    return interaction.update(payload);
                }
            }

            // --- PREMIUM (PREM) HANDLERS ---
            if (interaction.customId.startsWith('prem_')) {
                if (!db.isAdminOrHigher(interaction.user.id)) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> Only **Bot Admins** or **Developers** can manage Premium.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                const Premium = require('../utils/premium');
                const parts = interaction.customId.split('_');
                const type = parts[1]; // add (user) or guild
                const durationType = parts[2]; // 1, 7, 30, life
                const targetId = parts[3];

                let days = -1;
                if (durationType === '1') days = 1;
                else if (durationType === '7') days = 7;
                else if (durationType === '30') days = 30;
                else if (durationType === 'life') days = -1;

                if (type === 'add') {
                    const targetUser = await interaction.client.users.fetch(targetId).catch(() => null);
                    Premium.addPremiumUser(targetId, days);

                    // Sync No-Prefix
                    const NoPrefix = require('../utils/noprefix');
                    NoPrefix.addUser(targetId, days);

                    const success = new ContainerBuilder()
                        .addSectionComponents(
                            new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(
                                        `## <a:premium:1504245439967268965> User Premium Granted\n` +
                                        `**<a:blackdot:1500917796140351578> Subscription Details:**\n` +
                                        `› **Target Identity**\n` +
                                        `└ <@${targetId}>\n\n` +
                                        `› **Access Duration**\n` +
                                        `└ ${days === -1 ? '**Lifetime Access**' : `${days} Days`}`
                                    )
                                )
                                .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetUser?.displayAvatarURL({ extension: 'png', size: 1024 }) || interaction.client.user.displayAvatarURL()))
                        );
                    return interaction.update({ components: [success], flags: MessageFlags.IsComponentsV2 });
                } else if (type === 'guild') {
                    const targetGuild = interaction.client.guilds.cache.get(targetId);
                    Premium.addPremiumGuild(targetId, days);
                    const success = new ContainerBuilder()
                        .addSectionComponents(
                            new SectionBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(
                                        `## <:feather:1500912679487799519> Guild Premium Activated\n` +
                                        `**<a:blackdot:1500917796140351578> Activation Details:**\n` +
                                        `› **Target Server**\n` +
                                        `└ \`${targetId}\` ${targetGuild ? `(**${targetGuild.name}**)` : ''}\n\n` +
                                        `› **Access Duration**\n` +
                                        `└ ${days === -1 ? '**Lifetime Access**' : `${days} Days`}`
                                    )
                                )
                                .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetGuild?.iconURL({ extension: 'png', size: 1024 }) || interaction.client.user.displayAvatarURL()))
                        );
                    return interaction.update({ components: [success], flags: MessageFlags.IsComponentsV2 });
                }
            }


            // --- AFK BUTTON HANDLERS ---
            if (interaction.customId.startsWith('afk_')) {
                const parts = interaction.customId.split('_');

                // Stage 1: Choose Type -> Prompt DM
                if (parts[1] === 'type') {
                    const afkType = parts[2]; // 'global' or 'server'
                    const reasonSafe = parts[3];

                    const container = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`### Choose DM Preference`),
                            new TextDisplayBuilder().setContent(`> Do you want messages in your DM?`)
                        )
                        .addActionRowComponents(
                            new ActionRowBuilder().addComponents(
                                new ButtonBuilder()
                                    .setCustomId(`afk_dm_yes_${afkType}_${reasonSafe}`)
                                    .setLabel('Yes')
                                    .setStyle(ButtonStyle.Secondary),
                                new ButtonBuilder()
                                    .setCustomId(`afk_dm_no_${afkType}_${reasonSafe}`)
                                    .setLabel('No')
                                    .setStyle(ButtonStyle.Secondary)
                            )
                        );

                    return interaction.update({ components: [container], flags: MessageFlags.IsComponentsV2 });
                }

                // Stage 2: Finalize
                if (parts[1] === 'dm') {
                    const dmPref = parts[2] === 'yes';
                    const afkType = parts[3];
                    const reason = Buffer.from(parts[4], 'base64').toString('utf-8');
                    const db = require('../utils/database');

                    const afkData = {
                        reason: reason,
                        timestamp: Date.now(),
                        type: afkType,
                        dm: dmPref,
                        guildId: afkType === 'server' ? interaction.guildId : 'global',
                        pings: { count: 0, from: [] }
                    };

                    db.set('afk', interaction.user.id, afkData);

                    const afkSection = new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`**<:TickYes:1497176197879169145> AFK Activated!**\nㅤ`),
                            new TextDisplayBuilder().setContent(`<@${interaction.user.id}> Set their AFK status to **${afkType === 'server' ? 'Server' : 'Global'}**\n**Reason:** ${reason}\n**DM Notifications :** ${dmPref ? 'Enabled' : 'Disabled'}`)
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.user.displayAvatarURL({ size: 1024, forceStatic: false })));

                    const successCon = new ContainerBuilder()
                        .addSectionComponents(afkSection)
                        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:Cyan:1490025568744505505> You can touch the grass now.`));

                    await interaction.update({ components: [successCon], flags: MessageFlags.IsComponentsV2 });

                    // Nickname update
                    if (interaction.member && interaction.member.manageable) {
                        try {
                            const oldNick = interaction.member.displayName;
                            if (!oldNick.startsWith('[AFK]')) {
                                await interaction.member.setNickname(`[AFK] ${oldNick}`);
                            }
                        } catch (e) { }
                    }
                    return;
                }
            }

            // --- AUTOROLE BUTTON HANDLERS ---
            if (interaction.customId.startsWith('autorole_')) {
                const AutoRole = require('../utils/autorole');
                const AutoRoleCmd = require('../commands/autorole');
                const settings = AutoRole.getSettings(interaction.guildId);
                let con = null;

                if (interaction.customId === 'autorole_toggle') {
                    settings.enabled = !settings.enabled;
                    AutoRole.saveSettings(interaction.guildId, settings);
                    con = AutoRoleCmd.buildDashboard(interaction.guild, settings);
                }
                else if (interaction.customId === 'autorole_panel_back') {
                    con = AutoRoleCmd.buildDashboard(interaction.guild, settings);
                }
                else if (interaction.customId === 'autorole_reset') {
                    settings.roles = { all: [], humans: [], bots: [] };
                    AutoRole.saveSettings(interaction.guildId, settings);
                    con = AutoRoleCmd.buildDashboard(interaction.guild, settings);
                }
                else if (interaction.customId === 'autorole_manage_all') con = AutoRoleCmd.buildPicker('all');
                else if (interaction.customId === 'autorole_manage_humans') con = AutoRoleCmd.buildPicker('humans');
                else if (interaction.customId === 'autorole_manage_bots') con = AutoRoleCmd.buildPicker('bots');
                if (con) return await interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'help_home') {
                return await interaction.update({ components: [buildHomeContainer(interaction.guildId, interaction.client)], flags: MessageFlags.IsComponentsV2 });
            }

            // --- EMBED CREATOR HANDLERS ---
            if (interaction.customId.startsWith('embed_')) {
                try {
                    const Premium = require('../utils/premium');
                    const isPremium = Premium.isPremiumGuild(interaction.guildId) || Premium.isPremiumUser(interaction.user.id);

                    if (!isPremium && !interaction.isOwner) {
                        const premiumMsg = new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(`### <a:premium:1504245439967268965> Premium Feature`),
                                new TextDisplayBuilder().setContent(`The **Embed Creator Dashboard** is a **Premium Only** feature.\n\nEnjoy advanced security, music filters, and automated management by upgrading The Blueshot to Premium.`)
                            );

                        const row = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setLabel('Get Premium').setStyle(ButtonStyle.Link).setURL('https://discord.gg/3HYkqmuVth'),
                            new ButtonBuilder().setLabel('Premium Status').setCustomId('premium_status_check').setStyle(ButtonStyle.Secondary)
                        );

                        return interaction.reply({
                            components: [premiumMsg, row],
                            flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
                        });
                    }

                    const EmbedUI = require('../utils/embedUI');
                    const settings = db.get('embed_creator', interaction.user.id, {
                        mode: 'Embed',
                        channelId: null,
                        config: { Embed: {}, CV2: {} }
                    });

                    if (interaction.customId.startsWith('embed_mode_')) {
                        settings.mode = interaction.customId.split('_').pop();
                        db.set('embed_creator', interaction.user.id, settings);
                        return await interaction.update({ components: [EmbedUI.buildEmbedDashboard(settings)], flags: MessageFlags.IsComponentsV2 });
                    }

                    if (interaction.customId === 'embed_reset') {
                        db.set('embed_creator', interaction.user.id, { mode: 'Embed', channelId: null, config: { Embed: {}, CV2: {} } });
                        return await interaction.update({ components: [EmbedUI.buildEmbedDashboard({ mode: 'Embed', channelId: null, config: { Embed: {}, CV2: {} } })], flags: MessageFlags.IsComponentsV2 });
                    }

                    if (interaction.customId === 'embed_test') {
                        const testPayload = EmbedUI.buildEmbedMessage(settings, interaction);
                        return await interaction.reply({ ...testPayload, flags: MessageFlags.Ephemeral | (testPayload.flags || 0) });
                    }

                    if (interaction.customId === 'embed_post') {
                        const postPayload = EmbedUI.buildEmbedMessage(settings, interaction);
                        const channel = interaction.guild.channels.cache.get(settings.channelId) || interaction.channel;
                        try {
                            await channel.send(postPayload);
                            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Embed Posted:** Successfully sent to ${channel}.`));
                            return await interaction.update({ components: [success], flags: MessageFlags.IsComponentsV2 });
                        } catch (e) {
                            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Failed to Post:** ${e.message}`));
                            return await interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                        }
                    }

                    if (interaction.customId === 'embed_set_channel') {
                        const { ChannelSelectMenuBuilder, ChannelType, ActionRowBuilder } = require('discord.js');
                        const row = new ActionRowBuilder().addComponents(
                            new ChannelSelectMenuBuilder()
                                .setCustomId('embed_channel_select')
                                .setPlaceholder('Select the target channel')
                                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                        );
                        const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### 📍 Select Target Channel\nChoose where you want the embed to be posted.`));
                        return await interaction.reply({ components: [con, row], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }

                    // Field Edit Handlers
                    const fieldMap = {
                        'embed_edit_content': { label: 'Message Text (Content)', field: 'content' },
                        'embed_edit_title': { label: 'Embed Title', field: 'title' },
                        'embed_edit_description': { label: 'Embed Description', field: 'description' },
                        'embed_edit_color': { label: 'Embed Color (Hex)', field: 'color' },
                        'embed_edit_thumbnail': { label: 'Thumbnail URL', field: 'thumbnail' },
                        'embed_edit_image': { label: 'Main Image URL', field: 'image' },
                        'embed_edit_footer': { label: 'Footer Text', field: 'footer' },
                        'embed_edit_author': { label: 'Author Name', field: 'author' }
                    };

                    const fieldInfo = fieldMap[interaction.customId];
                    if (fieldInfo) {
                        return await handleInputCollector(interaction, `✏️ **Please type the new ${fieldInfo.label}:**\n-# Type \`none\` to remove this field.`, async (content) => {
                            const mode = settings.mode;
                            if (content.toLowerCase() === 'none') {
                                settings.config[mode][fieldInfo.field] = null;
                            } else {
                                settings.config[mode][fieldInfo.field] = content;
                            }
                            db.set('embed_creator', interaction.user.id, settings);
                            if (interaction.message) await interaction.message.edit({ components: [EmbedUI.buildEmbedDashboard(settings)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                        });
                    }
                } catch (error) {
                    console.error('[EMBED ERROR]', error);
                    const errorMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Interaction Error:** ${error.message}`));
                    if (interaction.replied || interaction.deferred) return await interaction.followUp({ components: [errorMsg], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    else return await interaction.reply({ components: [errorMsg], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
            }

            // --- BOOST UI HANDLERS ---
            if (interaction.customId.startsWith('boostui_')) {
                try {
                    const BoostUI = require('../utils/boostUI');
                    const settings = db.get('boost_ui_state', interaction.user.id, {
                        mode: 'CV2',
                        target: 'channel',
                        channelId: null,
                        config: { Embed: {}, CV2: {} }
                    });

                    if (interaction.customId.startsWith('boostui_mode_')) {
                        settings.mode = interaction.customId.split('_').pop();
                        db.set('boost_ui_state', interaction.user.id, settings);
                        return await interaction.update({ components: [BoostUI.buildEmbedDashboard(settings)], flags: MessageFlags.IsComponentsV2 });
                    }

                    if (interaction.customId === 'boostui_reset') {
                        db.set('boost_ui_state', interaction.user.id, { mode: 'CV2', target: settings.target, channelId: null, config: { Embed: {}, CV2: {} } });
                        return await interaction.update({ components: [BoostUI.buildEmbedDashboard({ mode: 'CV2', target: settings.target, channelId: null, config: { Embed: {}, CV2: {} } })], flags: MessageFlags.IsComponentsV2 });
                    }

                    if (interaction.customId === 'boostui_test') {
                        const testPayload = BoostUI.buildEmbedMessage(settings, interaction);
                        return await interaction.reply({ ...testPayload, flags: MessageFlags.Ephemeral | (testPayload.flags || 0) });
                    }

                    if (interaction.customId === 'boostui_toggle') {
                        settings.enabled = !settings.enabled;
                        db.set('boost_ui_state', interaction.user.id, settings);
                        return await interaction.update({ components: [BoostUI.buildEmbedDashboard(settings)], flags: MessageFlags.IsComponentsV2 });
                    }

                    if (interaction.customId === 'boostui_save') {
                        const mode = settings.mode;
                        const data = settings.config[mode] || {};

                        if (settings.target === 'channel') {
                            if (!settings.channelId) {
                                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Missing Channel:** Please click "Set Channel" first.`));
                                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                            }
                            const testPayload = BoostUI.buildEmbedMessage(settings, interaction);
                            const finalJsonStr = JSON.stringify(testPayload);
                            db.set('boost_config', interaction.guildId, { channelId: settings.channelId, message: finalJsonStr, enabled: settings.enabled });
                        } else {
                            const testPayload = BoostUI.buildEmbedMessage(settings, interaction);
                            const finalJsonStr = JSON.stringify(testPayload);
                            db.set('boost_dm', interaction.guildId, { message: finalJsonStr, enabled: settings.enabled });
                        }

                        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Configuration Saved:** The boost announcement system is now updated and ${settings.enabled ? '**ENABLED**' : '**DISABLED**'}.`));
                        return await interaction.update({ components: [success], flags: MessageFlags.IsComponentsV2 });
                    }

                    if (interaction.customId === 'boostui_set_channel') {
                        const { ChannelSelectMenuBuilder, ChannelType, ActionRowBuilder } = require('discord.js');
                        const row = new ActionRowBuilder().addComponents(
                            new ChannelSelectMenuBuilder()
                                .setCustomId('boostui_channel_select')
                                .setPlaceholder('Select the target channel')
                                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                        );
                        const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### 📍 Select Target Channel\nChoose where you want the boost announcement to be posted.`));
                        return await interaction.reply({ components: [con, row], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }

                    // Field Edit Handlers
                    const fieldMap = {
                        'boostui_edit_content': { label: 'Message Text (Content)', field: 'content' },
                        'boostui_edit_title': { label: 'Embed Title', field: 'title' },
                        'boostui_edit_description': { label: 'Embed Description', field: 'description' },
                        'boostui_edit_color': { label: 'Embed Color (Hex)', field: 'color' },
                        'boostui_edit_thumbnail': { label: 'Thumbnail URL', field: 'thumbnail' },
                        'boostui_edit_image': { label: 'Main Image URL', field: 'image' },
                        'boostui_edit_footer': { label: 'Footer Text', field: 'footer' },
                        'boostui_edit_author': { label: 'Author Name', field: 'author' }
                    };

                    const fieldInfo = fieldMap[interaction.customId];
                    if (fieldInfo) {
                        return await handleInputCollector(interaction, `✏️ **Please type the new ${fieldInfo.label}:**\n-# Type \`none\` to remove this field. You can use variables like \`{user}\` and \`{server_boosts}\`!`, async (content) => {
                            const mode = settings.mode;
                            if (content.toLowerCase() === 'none') {
                                settings.config[mode][fieldInfo.field] = null;
                            } else {
                                settings.config[mode][fieldInfo.field] = content;
                            }
                            db.set('boost_ui_state', interaction.user.id, settings);
                            if (interaction.message) await interaction.message.edit({ components: [BoostUI.buildEmbedDashboard(settings)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                        });
                    }
                } catch (error) {
                    console.error('[BOOSTUI ERROR]', error);
                    const errorMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Interaction Error:** ${error.message}`));
                    if (interaction.replied || interaction.deferred) return await interaction.followUp({ components: [errorMsg], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    else return await interaction.reply({ components: [errorMsg], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
            }

            // --- BOTSETUP HANDLERS ---
            if (interaction.customId.startsWith('botsetup_')) {
                const Premium = require('../utils/premium');
                const isPremium = Premium.isPremiumGuild(interaction.guildId);
                const isServerOwner = interaction.user.id === interaction.guild.ownerId;
                const isDev = interaction.isOwner;

                if (!isPremium || (!isServerOwner && !isDev)) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Unauthorized.** Only the Server Owner or Bot Developer in a Premium server can manage this.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                const BotSetup = require('../commands/botsetup');

                if (interaction.customId === 'botsetup_refresh') {
                    return await interaction.update(BotSetup.buildDashboard(interaction));
                } else if (interaction.customId === 'botsetup_reset') {
                    await interaction.guild.members.me.setNickname(null);
                    await interaction.client.rest.patch(`/guilds/${interaction.guildId}/members/@me`, { body: { avatar: null } });
                    db.delete('identity', interaction.guildId);
                    return await interaction.update(BotSetup.buildDashboard(interaction));
                } else if (interaction.customId === 'botsetup_edit_name') {
                    return await handleInputCollector(interaction, `📝 **Please type the new Nickname for The Blueshot:**`, async (content) => {
                        await interaction.guild.members.me.setNickname(content);
                        if (interaction.message) await interaction.message.edit(BotSetup.buildDashboard(interaction)).catch(() => { });
                    });
                } else if (interaction.customId === 'botsetup_edit_avatar') {
                    return await handleInputCollector(interaction, `🖼️ **Please provide the URL for the new Bot Avatar:**`, async (content) => {
                        const avatarData = await BotSetup.downloadAndEncodeImage(content);
                        if (avatarData) {
                            try {
                                const { Routes } = require('discord.js');
                                await interaction.client.rest.patch(Routes.guildMember(interaction.guildId, '@me'), { body: { avatar: avatarData } });
                            } catch (e) {
                                console.error('💥 Avatar Handler Error:', e);
                                throw new Error(`Discord API rejected the avatar: ${e.message}`);
                            }
                        } else {
                            throw new Error('Failed to download the provided image URL.');
                        }
                        if (interaction.message) await interaction.message.edit(BotSetup.buildDashboard(interaction)).catch(() => { });
                    });
                } else if (interaction.customId === 'botsetup_edit_banner') {
                    return await handleInputCollector(interaction, `🎨 **Please provide the URL for the new Bot Banner:**`, async (content) => {
                        const bannerData = await BotSetup.downloadAndEncodeImage(content);
                        if (bannerData) {
                            try {
                                const { Routes } = require('discord.js');
                                await interaction.client.rest.patch(Routes.guildMember(interaction.guildId, '@me'), { body: { banner: bannerData } });

                                const identity = db.get('identity', interaction.guildId, { banner: null });
                                db.set('identity', interaction.guildId, { ...identity, banner: content });
                            } catch (err) {
                                console.error('💥 Banner Handler Error:', err);
                                throw new Error(`Discord API rejected the banner: ${err.message}`);
                            }
                        } else {
                            throw new Error('Failed to download the provided image URL.');
                        }
                        if (interaction.message) await interaction.message.edit(BotSetup.buildDashboard(interaction)).catch(() => { });
                    });
                } else if (interaction.customId === 'botsetup_premium_enable' || interaction.customId === 'botsetup_premium_disable') {
                    if (!interaction.isOwner) return;
                    const active = interaction.customId.endsWith('enable');
                    if (active) Premium.addPremiumGuild(interaction.guildId, -1);
                    else Premium.removePremiumGuild(interaction.guildId);
                    return await interaction.update(BotSetup.buildDashboard(interaction));
                }
            }

            // --- WELCOMER BUTTON HANDLERS ---
            if (interaction.customId.startsWith('greet_')) {
                if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild) && !interaction.isOwner && interaction.user.id !== interaction.guild?.ownerId) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> You do not have permission to manage the welcomer system.`));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                const WelcomerUI = require('../utils/welcomerUI');
                const settings = db.get('welcomer', interaction.guildId, {
                    slots: {
                        '1': { enabled: false, type: 'None', channelId: null, data: {} },
                        '2': { enabled: false, type: 'None', channelId: null, data: {} },
                        '3': { enabled: false, type: 'None', channelId: null, data: {} }
                    },
                    dm: { enabled: false, data: {} },
                    leave: { enabled: false, data: {} },
                    pingRole: null
                });

                // Defensive checks to prevent undefined errors if DB structure was mutated
                settings.slots = settings.slots || {};
                settings.slots['1'] = settings.slots['1'] || { enabled: false, type: 'None', channelId: null, data: {} };
                settings.slots['2'] = settings.slots['2'] || { enabled: false, type: 'None', channelId: null, data: {} };
                settings.slots['3'] = settings.slots['3'] || { enabled: false, type: 'None', channelId: null, data: {} };
                settings.dm = settings.dm || { enabled: false, data: {} };
                settings.leave = settings.leave || { enabled: false, data: {} };

                if (interaction.customId === 'greet_back') {
                    return await interaction.update({ components: [WelcomerUI.buildMainDashboard(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'greet_variables') {
                    return await interaction.update({ components: [WelcomerUI.buildVariableLibrary()], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId.startsWith('greet_slot_')) {
                    const slotId = interaction.customId.split('_').pop();
                    const slot = settings.slots[slotId];
                    return await interaction.update({ components: [WelcomerUI.buildSlotConfig(slotId, slot)], flags: MessageFlags.IsComponentsV2 });
                }


                if (interaction.customId.startsWith('greet_toggle_slot_')) {
                    const slotId = interaction.customId.split('_').pop();
                    settings.slots[slotId].enabled = !settings.slots[slotId].enabled;
                    db.set('welcomer', interaction.guildId, settings);
                    return await interaction.update({ components: [WelcomerUI.buildSlotConfig(slotId, settings.slots[slotId])], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId.startsWith('greet_reset_slot_')) {
                    const slotId = interaction.customId.split('_').pop();
                    settings.slots[slotId] = { enabled: false, type: 'None', channelId: null, data: {} };
                    db.set('welcomer', interaction.guildId, settings);
                    return await interaction.update({ components: [WelcomerUI.buildSlotConfig(slotId, settings.slots[slotId])], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'greet_ping_role') {
                    const { RoleSelectMenuBuilder } = require('discord.js');
                    const row = new ActionRowBuilder().addComponents(
                        new RoleSelectMenuBuilder().setCustomId('greet_ping_role_select').setPlaceholder('Select a role to ping on join').setMaxValues(1)
                    );
                    const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### 🔔 Select Ping Role\nThis role will be mentioned whenever a new member joins and a welcome message is dispatched.`));
                    return await interaction.reply({ components: [con, row], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'greet_reset_all') {
                    db.delete('welcomer', interaction.guildId);
                    const fresh = {
                        slots: {
                            '1': { enabled: false, type: 'None', channelId: null, data: {} },
                            '2': { enabled: false, type: 'None', channelId: null, data: {} },
                            '3': { enabled: false, type: 'None', channelId: null, data: {} }
                        },
                        dm: { enabled: false, data: {} },
                        leave: { enabled: false, data: {} },
                        pingRole: null
                    };
                    db.set('welcomer', interaction.guildId, fresh);
                    return await interaction.update({ components: [WelcomerUI.buildMainDashboard(interaction.guild, fresh)], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId.startsWith('greet_edit_channel_')) {
                    const slotId = interaction.customId.split('_').pop();
                    const { ChannelSelectMenuBuilder, ChannelType } = require('discord.js');
                    const label = slotId === 'leave' ? 'Goodbye' : `Welcome ${slotId}`;
                    const row = new ActionRowBuilder().addComponents(
                        new ChannelSelectMenuBuilder().setCustomId(`greet_channel_select_${slotId}`).setPlaceholder(`Select the ${label.toLowerCase()} channel`).addChannelTypes(ChannelType.GuildText)
                    );
                    const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### 📡 Select ${label} Channel`));
                    return await interaction.reply({ components: [con, row], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId.startsWith('greet_autodelete_')) {
                    const slotId = interaction.customId.split('_').pop();
                    return await handleInputCollector(interaction, `⏳ **Please type the auto-delete duration for Slot ${slotId}:**\n-# Examples: \`5s\`, \`10m\`, \`1h\`, or \`Off\``, async (content) => {
                        const settings = db.get('welcomer', interaction.guildId);
                        settings.slots = settings.slots || {};
                        if (settings.slots[slotId]) {
                            settings.slots[slotId].autodelete = content;
                            db.set('welcomer', interaction.guildId, settings);
                        }
                        if (interaction.message) await interaction.message.edit({ components: [WelcomerUI.buildSlotConfig(slotId, settings.slots[slotId])], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                    });
                }

                if (interaction.customId.startsWith('greet_test_slot_')) {
                    const slotId = interaction.customId.split('_').pop();
                    const slot = settings.slots[slotId];
                    const testMsg = WelcomerUI.buildMessage(interaction.member, interaction.guild, slot);

                    const feedback = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`🚀 **Sending test welcome ${slotId} to channel...**`));
                    await interaction.reply({ components: [feedback], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });

                    const channel = interaction.guild.channels.cache.get(slot.channelId) || interaction.channel;
                    const msg = await channel.send(testMsg).catch(() => { });

                    if (msg && slot.autodelete) {
                        const delay = WelcomerUI.parseDuration(slot.autodelete);
                        if (delay) {
                            setTimeout(() => {
                                msg.delete().catch(() => { });
                            }, delay);
                        }
                    }
                    return;
                }

                if (interaction.customId === 'greet_dm_config') {
                    settings.dm = settings.dm || { enabled: false, type: 'None', data: {} };
                    return await interaction.update({ components: [WelcomerUI.buildDMConfig(settings.dm)], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'greet_toggle_dm') {
                    settings.dm = settings.dm || { enabled: false, type: 'None', data: {} };
                    settings.dm.enabled = !settings.dm.enabled;
                    db.set('welcomer', interaction.guildId, settings);
                    return await interaction.update({ components: [WelcomerUI.buildDMConfig(settings.dm)], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'greet_test_dm') {
                    const testMsg = WelcomerUI.buildMessage(interaction.member, interaction.guild, settings.dm);
                    try {
                        await interaction.user.send(testMsg);
                        const feedback = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Test DM Sent:** Please check your direct messages.`));
                        return await interaction.reply({ components: [feedback], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    } catch (e) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Failed to send DM:** Ensure your DMs are open.`));
                        return await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }
                }

                if (interaction.customId === 'greet_leave_config') {
                    settings.leave = settings.leave || { enabled: false, type: 'None', channelId: null, data: {} };
                    return await interaction.update({ components: [WelcomerUI.buildLeaveConfig(settings.leave)], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'greet_toggle_leave') {
                    settings.leave = settings.leave || { enabled: false, type: 'None', channelId: null, data: {} };
                    settings.leave.enabled = !settings.leave.enabled;
                    db.set('welcomer', interaction.guildId, settings);
                    return await interaction.update({ components: [WelcomerUI.buildLeaveConfig(settings.leave)], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'greet_test_leave') {
                    settings.leave = settings.leave || { enabled: false, type: 'None', channelId: null, data: {} };
                    if (!settings.leave.channelId) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Error:** Please set a channel first before testing.`));
                        return await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }
                    const channel = interaction.guild.channels.cache.get(settings.leave.channelId);
                    if (!channel) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Error:** The configured channel is invalid or missing.`));
                        return await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }
                    const testMsg = WelcomerUI.buildMessage(interaction.member, interaction.guild, settings.leave);
                    try {
                        await channel.send(testMsg);
                        const feedback = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Test Sent:** Check <#${channel.id}>.`));
                        return await interaction.reply({ components: [feedback], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    } catch (e) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Failed to send:** Check my permissions in <#${channel.id}>.`));
                        return await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }
                }

                if (interaction.customId === 'reset_log_message_join') {
                    const welcomer = db.get('welcomer', interaction.guildId);
                    if (welcomer?.slots?.['1']?.data) {
                        welcomer.slots['1'].data.message = '{user} has joined the server!';
                        db.set('welcomer', interaction.guildId, welcomer);
                    }
                    const logs = db.get('invite-logs', interaction.guildId);
                    if (logs) {
                        logs.joinMessage = null;
                        db.set('invite-logs', interaction.guildId, logs);
                    }
                    const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
                    const success = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## Blueshot join logger`),
                            new TextDisplayBuilder().setContent(`Join message has been reset to default.`)
                        )
                        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`-# Today at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`)
                        );
                    return await interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'reset_log_message_leave') {
                    const welcomer = db.get('welcomer', interaction.guildId);
                    if (welcomer?.leave?.data) {
                        welcomer.leave.data.message = '{user} has left the server.';
                        db.set('welcomer', interaction.guildId, welcomer);
                    }
                    const logs = db.get('invite-logs', interaction.guildId);
                    if (logs) {
                        logs.leaveMessage = null;
                        db.set('invite-logs', interaction.guildId, logs);
                    }
                    const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
                    const success = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`## Blueshot leave logger`),
                            new TextDisplayBuilder().setContent(`Leave message has been reset to default.`)
                        )
                        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`-# Today at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`)
                        );
                    return await interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId.startsWith('greet_type_simple_')) {
                    const slotId = interaction.customId.split('_').pop();
                    const target = slotId === 'dm' ? settings.dm : (slotId === 'leave' ? settings.leave : settings.slots[slotId]);
                    target.type = 'SIMPLE';
                    db.set('welcomer', interaction.guildId, settings);

                    return await handleInputCollector(interaction, `💬 **Type your welcome message for ${slotId === 'dm' ? 'DM' : (slotId === 'leave' ? 'Goodbye' : `slot ${slotId}`)} (2 min).**`, async (content) => {
                        const settings = db.get('welcomer', interaction.guildId);
                        settings.slots = settings.slots || {};
                        settings.slots['1'] = settings.slots['1'] || { enabled: false, type: 'None', channelId: null, data: {} };
                        settings.slots['2'] = settings.slots['2'] || { enabled: false, type: 'None', channelId: null, data: {} };
                        settings.slots['3'] = settings.slots['3'] || { enabled: false, type: 'None', channelId: null, data: {} };
                        settings.dm = settings.dm || { enabled: false, data: {} };
                        settings.leave = settings.leave || { enabled: false, data: {} };

                        const subTarget = slotId === 'dm' ? settings.dm : (slotId === 'leave' ? settings.leave : settings.slots[slotId]);
                        subTarget.data = subTarget.data || {};
                        subTarget.data.message = content;
                        db.set('welcomer', interaction.guildId, settings);
                        const con = slotId === 'dm' ? WelcomerUI.buildDMConfig(subTarget) : (slotId === 'leave' ? WelcomerUI.buildLeaveConfig(subTarget) : WelcomerUI.buildSlotConfig(slotId, subTarget));
                        if (interaction.message) await interaction.message.edit({ components: [con], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                    });
                }

                if (interaction.customId.startsWith('greet_type_canvas_') || interaction.customId.startsWith('greet_type_cv2_') || interaction.customId.startsWith('greet_type_embed_')) {
                    const parts = interaction.customId.split('_');
                    const rawType = parts[2];
                    const type = rawType.toUpperCase();
                    const slotId = parts[3];

                    const target = slotId === 'dm' ? settings.dm : (slotId === 'leave' ? settings.leave : settings.slots[slotId]);
                    target.type = type;
                    target.config = target.config || {};
                    if (!target.config[type]) {
                        target.config[type] = target.data ? { ...target.data } : {};
                    }

                    db.set('welcomer', interaction.guildId, settings);

                    if (type === 'EMBED' || type === 'CV2') {
                        return await interaction.update({
                            components: [WelcomerUI.buildEmbedConfig(slotId, target.config[type], type)],
                            flags: MessageFlags.IsComponentsV2
                        });
                    }
                    const con = slotId === 'dm' ? WelcomerUI.buildDMConfig(target) : (slotId === 'leave' ? WelcomerUI.buildLeaveConfig(target) : WelcomerUI.buildSlotConfig(slotId, target));
                    return await interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId.startsWith('greet_embed_edit_')) {
                    const parts = interaction.customId.split('_');
                    const field = parts[3];
                    const slotId = parts[4];
                    const fieldMap = { 'message': 'message', 'title': 'title', 'desc': 'description', 'footer': 'footer', 'author': 'author', 'thumb': 'thumbnail', 'image': 'image', 'color': 'color' };
                    const actualField = fieldMap[field] || field;

                    return await handleInputCollector(interaction, `✏️ **Please type the new ${actualField} for ${slotId === 'dm' ? 'DM' : (slotId === 'leave' ? 'Goodbye' : `Welcome ${slotId}`)}:**`, async (content) => {
                        const settings = db.get('welcomer', interaction.guildId);
                        settings.slots = settings.slots || {};
                        settings.slots['1'] = settings.slots['1'] || { enabled: false, type: 'None', channelId: null, data: {} };
                        settings.slots['2'] = settings.slots['2'] || { enabled: false, type: 'None', channelId: null, data: {} };
                        settings.slots['3'] = settings.slots['3'] || { enabled: false, type: 'None', channelId: null, data: {} };
                        settings.dm = settings.dm || { enabled: false, data: {} };
                        settings.leave = settings.leave || { enabled: false, data: {} };

                        const target = slotId === 'dm' ? settings.dm : (slotId === 'leave' ? settings.leave : settings.slots[slotId]);
                        const type = target.type || 'EMBED';

                        target.config = target.config || {};
                        target.config[type] = target.config[type] || {};
                        target.config[type][actualField] = content;

                        db.set('welcomer', interaction.guildId, settings);
                        if (interaction.message) await interaction.message.edit({ components: [WelcomerUI.buildEmbedConfig(slotId, target.config[type], type)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                    });
                }

                if (interaction.customId.startsWith('greet_thumb_select_')) {
                    const slotId = interaction.customId.split('_').pop();
                    const value = interaction.values[0];

                    if (value === 'custom') {
                        return await handleInputCollector(interaction, `🖼️ **Please provide the direct URL for the custom thumbnail:**`, async (content) => {
                            const settings = db.get('welcomer', interaction.guildId);
                            settings.slots = settings.slots || {};
                            settings.slots['1'] = settings.slots['1'] || { enabled: false, type: 'None', channelId: null, data: {} };
                            settings.slots['2'] = settings.slots['2'] || { enabled: false, type: 'None', channelId: null, data: {} };
                            settings.slots['3'] = settings.slots['3'] || { enabled: false, type: 'None', channelId: null, data: {} };
                            settings.dm = settings.dm || { enabled: false, data: {} };
                            settings.leave = settings.leave || { enabled: false, data: {} };

                            const target = slotId === 'dm' ? settings.dm : (slotId === 'leave' ? settings.leave : settings.slots[slotId]);
                            const type = target.type || 'EMBED';
                            target.config = target.config || {};
                            target.config[type] = target.config[type] || {};
                            target.config[type].thumbnail = content;
                            db.set('welcomer', interaction.guildId, settings);
                            if (interaction.message) await interaction.message.edit({ components: [WelcomerUI.buildEmbedConfig(slotId, target.config[type], type)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                        });
                    } else {
                        const target = slotId === 'dm' ? settings.dm : (slotId === 'leave' ? settings.leave : settings.slots[slotId]);
                        const type = target.type || 'EMBED';
                        target.config = target.config || {};
                        target.config[type] = target.config[type] || {};
                        target.config[type].thumbnail = value === 'none' ? null : value;
                        db.set('welcomer', interaction.guildId, settings);
                        return await interaction.update({ components: [WelcomerUI.buildEmbedConfig(slotId, target.config[type], type)], flags: MessageFlags.IsComponentsV2 });
                    }
                }

                if (interaction.customId === 'greet_dm') {
                    // Legacy button - redirect to config or toggle
                    settings.dm = settings.dm || { enabled: false, type: 'None', data: {} };
                    settings.dm.enabled = !settings.dm.enabled;
                    db.set('welcomer', interaction.guildId, settings);
                    return await interaction.update({ components: [WelcomerUI.buildMainDashboard(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 });
                }
            }

            // --- YOUTUBE VERIFICATION HANDLERS ---
            if (interaction.customId.startsWith('ytverify_')) {
                const settings = db.get('yt-verify', interaction.guildId, {
                    enabled: false,
                    ytChannelName: null,
                    ytChannelUrl: null,
                    roleId: null,
                    channelId: null,
                    reviewChannelId: null,
                    logChannelId: null
                });

                // ADMIN ONLY CHECK for config buttons
                const adminButtons = ['ytverify_toggle', 'ytverify_edit_name', 'ytverify_edit_link', 'ytverify_edit_role', 'ytverify_edit_channel', 'ytverify_edit_review', 'ytverify_edit_logs', 'ytverify_send_prompt', 'ytverify_reset'];
                if (adminButtons.includes(interaction.customId)) {
                    if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild) && !interaction.isOwner && interaction.user.id !== interaction.guild?.ownerId) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> You do not have permission to manage YouTube Verification.`));
                        return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                    }
                }

                if (interaction.customId === 'ytverify_toggle') {
                    settings.enabled = !settings.enabled;
                    db.set('yt-verify', interaction.guildId, settings);
                    return await interaction.update({ components: [YTVerifyUI.buildDashboard(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'ytverify_reset') {
                    db.delete('yt-verify', interaction.guildId);
                    const fresh = { enabled: false, ytChannelName: null, ytChannelUrl: null, roleId: null, channelId: null, reviewChannelId: null, logChannelId: null };
                    db.set('yt-verify', interaction.guildId, fresh);
                    return await interaction.update({ components: [YTVerifyUI.buildDashboard(interaction.guild, fresh)], flags: MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'ytverify_edit_name') {
                    return await handleInputCollector(interaction, `✏️ **Type the YouTube Channel Name:**`, async (content) => {
                        settings.ytChannelName = content;
                        db.set('yt-verify', interaction.guildId, settings);
                        if (interaction.message) await interaction.message.edit({ components: [YTVerifyUI.buildDashboard(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                    });
                }

                if (interaction.customId === 'ytverify_edit_link') {
                    return await handleInputCollector(interaction, `🔗 **Type the YouTube Channel Link:**`, async (content) => {
                        settings.ytChannelUrl = content;
                        db.set('yt-verify', interaction.guildId, settings);
                        if (interaction.message) await interaction.message.edit({ components: [YTVerifyUI.buildDashboard(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                    });
                }

                if (interaction.customId === 'ytverify_edit_role') {
                    const { RoleSelectMenuBuilder } = require('discord.js');
                    const row = new ActionRowBuilder().addComponents(
                        new RoleSelectMenuBuilder().setCustomId('ytverify_role_select').setPlaceholder('Select the verification role').setMaxValues(1)
                    );
                    const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### 🛡️ Select Verification Role\nUsers will receive this role after their subscription is verified.`));
                    return await interaction.reply({ components: [con, row], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'ytverify_edit_channel' || interaction.customId === 'ytverify_edit_review' || interaction.customId === 'ytverify_edit_logs') {
                    const type = interaction.customId.split('_').pop();
                    const { ChannelSelectMenuBuilder, ChannelType } = require('discord.js');
                    const row = new ActionRowBuilder().addComponents(
                        new ChannelSelectMenuBuilder()
                            .setCustomId(`ytverify_channel_select_${type}`)
                            .setPlaceholder(`Select the ${type} channel`)
                            .addChannelTypes(ChannelType.GuildText)
                    );
                    const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### 📡 Select ${type.charAt(0).toUpperCase() + type.slice(1)} Channel`));
                    return await interaction.reply({ components: [con, row], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                if (interaction.customId === 'ytverify_send_prompt') {
                    const channel = interaction.guild.channels.cache.get(settings.channelId) || interaction.channel;
                    const prompt = YTVerifyUI.buildVerifyPrompt(settings);
                    try {
                        await channel.send({ components: [prompt], flags: MessageFlags.IsComponentsV2 });
                        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Prompt Sent:** Verification prompt has been sent to <#${channel.id}>.`));
                        return await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    } catch (e) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Failed to Send:** ${e.message}`));
                        return await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }
                }

                // USER SUBMISSION HANDLER (AUTOMATED OCR)
                if (interaction.customId === 'ytverify_start_submission') {
                    if (!settings.enabled) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **System Offline:** YouTube verification is currently disabled.`));
                        return await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }

                    if (settings.roleId && interaction.member.roles.cache.has(settings.roleId)) {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Already Verified:** You already have the verification role.`));
                        return await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    }

                    const instructions = YTVerifyUI.buildVerifyInstructions();
                    await interaction.reply({ components: [instructions], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });

                    const filter = m => m.author.id === interaction.user.id && m.attachments.size > 0;
                    const collector = interaction.channel.createMessageCollector({ filter, time: 600000, max: 1 }); // 10 Minutes to submit

                    collector.on('collect', async m => {
                        const attachment = m.attachments.first();
                        if (!attachment || !attachment.contentType?.startsWith('image/')) {
                            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Invalid Submission:** Please upload a valid image screenshot.`));
                            return await interaction.followUp({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                        }

                        // Instant feedback
                        const waiting = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:loader:1497177209457082388> **Verifying Submission:** Running AI analysis on your screenshot...`));
                        const waitingMsg = await interaction.followUp({ components: [waiting], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });

                        try {
                            // Fetch buffer
                            const response = await fetch(attachment.url);
                            if (!response.ok) throw new Error('Failed to download image.');
                            const buffer = await response.buffer();

                            // Use persistent worker for speed
                            const worker = await getOCRWorker();
                            const { data: { text } } = await worker.recognize(buffer);

                            const ocrText = text.toLowerCase().replace(/\s+/g, ' ');
                            const channelName = (settings.ytChannelName || '').toLowerCase();

                            // Robust subscription check (handles mobile font/icon artifacts)
                            const isSubscribed = /subscrib[ed|ing|er|e]/i.test(ocrText) || ocrText.includes('subscr') || ocrText.includes('scribed');

                            // Robust channel name check (handles handles @name and spacing)
                            let hasChannelName = true;
                            if (channelName) {
                                const cleanName = channelName.replace(/[^a-z0-9]/g, '');
                                const cleanOCR = ocrText.replace(/[^a-z0-9]/g, '');
                                hasChannelName = cleanOCR.includes(cleanName) || ocrText.includes(channelName);
                            }

                            if (isSubscribed && hasChannelName) {
                                // SUCCESS
                                if (settings.roleId) {
                                    await interaction.member.roles.add(settings.roleId).catch(() => { });
                                }

                                const success = new ContainerBuilder().addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`### 🎉 Verification Successful`),
                                    new TextDisplayBuilder().setContent(`I've confirmed your subscription to **${settings.ytChannelName || 'our channel'}**! You've been granted the <@&${settings.roleId}> role.`)
                                );
                                await interaction.editReply({ components: [success] });

                                // DM User
                                try {
                                    await interaction.user.send({ components: [success], flags: MessageFlags.IsComponentsV2 });
                                } catch (e) { }

                                // Log to log channel
                                const logChannel = interaction.guild.channels.cache.get(settings.logChannelId);
                                if (logChannel) {
                                    const log = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:TickYes:1497176197879169145> Auto-Verification Log\n**User:** <@${interaction.user.id}>\n**Result:** Success (OCR Match)`));
                                    await logChannel.send({ components: [log], flags: MessageFlags.IsComponentsV2 });
                                }
                            } else {
                                // FAILURE - Offer manual review
                                const reason = !isSubscribed ? 'Subscription status not detected.' : `Channel name "${settings.ytChannelName}" not found in screenshot.`;

                                const fail = new ContainerBuilder().addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`### ❌ Verification Unsuccessful`),
                                    new TextDisplayBuilder().setContent(`The AI couldn't verify your subscription automatically. This often happens with phone screenshots if text is too small or obscured.\n\n**Detected Reason:** ${reason}`)
                                );

                                const row = new ActionRowBuilder().addComponents(
                                    new ButtonBuilder()
                                        .setCustomId('ytverify_manual_review')
                                        .setLabel('Request Manual Review')
                                        .setStyle(ButtonStyle.Primary)
                                        .setEmoji('🛡️')
                                );

                                // Temporarily store URL for manual review if they click it
                                if (!interaction.client.verificationCache) interaction.client.verificationCache = new Map();
                                interaction.client.verificationCache.set(interaction.user.id, {
                                    url: attachment.url,
                                    guildId: interaction.guildId
                                });

                                await interaction.editReply({ components: [fail, row] });

                                // Log failure
                                const logChannel = interaction.guild.channels.cache.get(settings.logChannelId);
                                if (logChannel) {
                                    const log = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ⚠️ Auto-Verification Failed\n**User:** <@${interaction.user.id}>\n**Reason:** ${reason}`));
                                    await logChannel.send({ components: [log], flags: MessageFlags.IsComponentsV2 });
                                }
                            }

                            // Delete the user's screenshot message
                            if (m.deletable) await m.delete().catch(() => { });

                        } catch (err) {
                            console.error('[OCR ERROR]', err);
                            const error = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Technical Error:** Analysis failed. Please try again or contact staff.`));
                            await interaction.editReply({ components: [error] });
                            if (m.deletable) await m.delete().catch(() => { });
                        }
                    });

                    collector.on('end', collected => {
                        if (collected.size === 0) {
                            interaction.followUp({
                                components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Verification Failed:** You didn\'t upload a screenshot within 10 minutes.'))],
                                flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
                            }).catch(() => { });
                        }
                    });
                    return;
                }

                // NEW: Manual Review Request Handler
                if (interaction.customId === 'ytverify_manual_review') {
                    const cache = interaction.client.verificationCache?.get(interaction.user.id);
                    if (!cache) {
                        return interaction.reply({ content: 'Session expired. Please try uploading again.', flags: MessageFlags.Ephemeral });
                    }

                    const reviewChannel = interaction.guild.channels.cache.get(settings.reviewChannelId);
                    if (!reviewChannel) {
                        return interaction.reply({ content: 'Manual review is not configured in this server. Please contact an admin.', flags: MessageFlags.Ephemeral });
                    }

                    const reviewPanel = YTVerifyUI.buildReviewPanel(interaction.user, cache.url, interaction.guild.name);
                    await reviewChannel.send({ components: [reviewPanel], flags: MessageFlags.IsComponentsV2 });

                    const success = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Request Sent:** Staff have been notified to review your screenshot manually. You will receive a DM once they take action.`)
                    );
                    return await interaction.update({ components: [success], flags: MessageFlags.IsComponentsV2 });
                }

                // STAFF REVIEW HANDLERS (Manual Backup)
                if (interaction.customId.startsWith('ytverify_approve_') || interaction.customId.startsWith('ytverify_deny_')) {
                    if (!interaction.member.permissions.has('ManageRoles')) return;

                    const action = interaction.customId.split('_')[1];
                    const targetId = interaction.customId.split('_')[2];
                    const targetMember = await interaction.guild.members.fetch(targetId).catch(() => null);

                    if (action === 'approve') {
                        if (targetMember && settings.roleId) {
                            await targetMember.roles.add(settings.roleId).catch(() => { });
                            try {
                                const successDM = new ContainerBuilder().addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`### 🎉 Verification Approved`),
                                    new TextDisplayBuilder().setContent(`Your YouTube subscription verification for **${interaction.guild.name}** has been approved! You have received the <@&${settings.roleId}> role.`)
                                );
                                await targetMember.send({ components: [successDM], flags: MessageFlags.IsComponentsV2 });
                            } catch (e) { }
                        }

                        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Approved:** <@${targetId}> has been verified.`));
                        await interaction.update({ components: [success], flags: MessageFlags.IsComponentsV2 });
                    } else {
                        if (targetMember) {
                            try {
                                const denyDM = new ContainerBuilder().addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`### ❌ Verification Denied`),
                                    new TextDisplayBuilder().setContent(`Your YouTube subscription verification for **${interaction.guild.name}** was denied by staff.`)
                                );
                                await targetMember.send({ components: [denyDM], flags: MessageFlags.IsComponentsV2 });
                            } catch (e) { }
                        }

                        const denied = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Denied:** Verification for <@${targetId}> was rejected.`));
                        await interaction.update({ components: [denied], flags: MessageFlags.IsComponentsV2 });
                    }
                    return;
                }
            }
        }

        if (interaction.isStringSelectMenu()) {
            if (interaction.customId === 'help_category_select' || interaction.customId === 'help_category_select_core' || interaction.customId === 'help_category_select_extra') {
                const p = db.get('prefixes', interaction.guildId, { prefix: process.env.PREFIX || '?' });
                const category = interaction.values[0].replace('help_cat_', '').replace(/_/g, ' ');
                return await interaction.update({ components: [buildCategoryContainer(category, p.prefix, interaction.client, 0, interaction.user, interaction.guildId)], flags: MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'antibot_select_remove') {
                try {
                    if (!interaction.member.permissions.has('Administrator') && interaction.user.id !== interaction.guild.ownerId) {
                        return interaction.reply({ content: 'Unauthorized', ephemeral: true });
                    }
                    const selected = interaction.values;
                    let channels = db.get('antibot_chat', interaction.guildId, []);
                    channels = channels.filter(c => !selected.includes(c));
                    db.set('antibot_chat', interaction.guildId, channels);
                    const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Anti-Bot Chat:** Successfully removed channels.`));
                    return interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
                } catch (error) {
                    console.error('[ANTIBOT ERROR]', error);
                    const errorMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Error:** ${error.message}`));
                    return interaction.reply({ components: [errorMsg], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
            }


            if (interaction.customId.startsWith('greet_thumb_select_')) {
                const slotId = interaction.customId.split('_').pop();
                const value = interaction.values[0];

                if (value === 'custom') {
                    return await handleInputCollector(interaction, `🖼️ **Please provide the direct URL for the custom thumbnail:**`, async (content) => {
                        const settings = db.get('welcomer', interaction.guildId);
                        settings.slots[slotId].data.thumbnail = content;
                        db.set('welcomer', interaction.guildId, settings);
                        const WelcomerUI = require('../utils/welcomerUI');
                        if (interaction.message) await interaction.message.edit({ components: [WelcomerUI.buildEmbedConfig(slotId, settings.slots[slotId].data)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                    });
                } else {
                    const settings = db.get('welcomer', interaction.guildId);
                    const type = settings.slots[slotId].type || 'EMBED';

                    settings.slots[slotId].config = settings.slots[slotId].config || {};
                    settings.slots[slotId].config[type] = settings.slots[slotId].config[type] || {};
                    settings.slots[slotId].config[type].thumbnail = value === 'none' ? null : value;

                    db.set('welcomer', interaction.guildId, settings);
                    const WelcomerUI = require('../utils/welcomerUI');
                    const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Thumbnail set to: \`${value}\`**`));
                    await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    if (interaction.message) await interaction.message.edit({ components: [WelcomerUI.buildEmbedConfig(slotId, settings.slots[slotId].config[type], type)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                    return;
                }
            }
            if (interaction.customId.startsWith('role_select_type_')) {
                const action = interaction.customId.split('_').pop();
                if (interaction.values[0] === 'user') return await interaction.update({ components: [RoleUI.buildUserPicker(action)], flags: MessageFlags.IsComponentsV2 });
                return await interaction.update({ components: [RoleUI.buildRolePicker(action, interaction.values[0])], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'music_filter_select') {
                const player = interaction.client.poru.players.get(interaction.guild.id);
                if (!player) return;
                const f = interaction.values[0];
                await player.filters.clearFilters();

                if (f === 'filter_reset') {
                    await player.filters.setEqualizer([{ band: 0, gain: 0 }, { band: 1, gain: 0 }, { band: 2, gain: 0 }, { band: 3, gain: 0 }, { band: 4, gain: 0 }, { band: 5, gain: 0 }, { band: 6, gain: 0 }, { band: 7, gain: 0 }, { band: 8, gain: 0 }, { band: 9, gain: 0 }, { band: 10, gain: 0 }, { band: 11, gain: 0 }, { band: 12, gain: 0 }, { band: 13, gain: 0 }, { band: 14, gain: 0 }]);
                    await player.filters.setTimescale({ speed: 1.0, pitch: 1.0, rate: 1.0 });
                    await player.filters.setRotation({ rotationHz: 0 });
                    await player.filters.clearFilters(); // Clear the internal cache just in case
                }
                if (f === 'filter_bassboost') {
                    await player.filters.setEqualizer([{ band: 0, gain: 0.6 }, { band: 1, gain: 0.67 }, { band: 2, gain: 0.67 }, { band: 3, gain: 0.4 }, { band: 4, gain: 0.15 }]);
                } else if (f === 'filter_nightcore') {
                    await player.filters.setTimescale({ speed: 1.2, pitch: 1.2, rate: 1.0 });
                } else if (f === 'filter_vaporwave') {
                    await player.filters.setTimescale({ speed: 0.85, pitch: 0.8, rate: 1.0 });
                } else if (f === 'filter_8d') {
                    await player.filters.setRotation({ rotationHz: 0.2 });
                } else if (f === 'filter_soft') {
                    await player.filters.setEqualizer([{ band: 0, gain: 0.1 }, { band: 1, gain: 0.1 }, { band: 2, gain: 0.05 }, { band: 3, gain: 0.05 }, { band: 4, gain: 0.05 }, { band: 5, gain: -0.05 }, { band: 6, gain: -0.05 }, { band: 7, gain: -0.1 }, { band: 8, gain: -0.1 }, { band: 9, gain: -0.1 }, { band: 10, gain: -0.1 }, { band: 11, gain: -0.1 }, { band: 12, gain: -0.1 }, { band: 13, gain: -0.1 }, { band: 14, gain: -0.1 }]);
                } else if (f === 'filter_pop') {
                    await player.filters.setEqualizer([{ band: 0, gain: -0.1 }, { band: 1, gain: 0.1 }, { band: 2, gain: 0.2 }, { band: 3, gain: 0.3 }, { band: 4, gain: 0.45 }, { band: 5, gain: 0.15 }, { band: 6, gain: 0.15 }, { band: 7, gain: 0.15 }, { band: 8, gain: 0.15 }, { band: 9, gain: 0.15 }, { band: 10, gain: 0.15 }, { band: 11, gain: 0.15 }, { band: 12, gain: 0.15 }, { band: 13, gain: 0.15 }, { band: 14, gain: 0.15 }]);
                }

                const filterDisplayName = f === 'filter_reset' ? 'CLEARED ALL' : f.replace('filter_', '').toUpperCase();
                return interaction.reply({
                    components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> Audio filter state: **${filterDisplayName}**`))],
                    flags: MessageFlags.IsComponentsV2
                });
            }
            if (interaction.customId === 'antinuke_toggle_select') {
                const s = AntiNuke.getSettings(interaction.guildId);
                Object.keys(s.protections).forEach(k => s.protections[k] = false);
                interaction.values.forEach(v => s.protections[v] = true);
                AntiNuke.saveSettings(interaction.guildId, s);
                return await interaction.update({ components: [AntiNukeUI.buildModulesContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'antinuke_whitelist_select_user') {
                const uid = interaction.values[0]; if (uid === 'none') return;
                const perms = AntiNuke.getWhitelistUser(interaction.guildId, uid);
                return await interaction.update({ components: [AntiNukeUI.buildUserConfigContainer(uid, perms)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId.startsWith('antinuke_user_perm_toggle_')) {
                const uid = interaction.customId.split('_').pop();
                const settings = AntiNuke.getSettings(interaction.guildId);
                Object.keys(settings.whitelists[uid]).forEach(k => settings.whitelists[uid][k] = false);
                interaction.values.forEach(p => settings.whitelists[uid][p] = true);
                AntiNuke.saveSettings(interaction.guildId, settings);
                return await interaction.update({ components: [AntiNukeUI.buildUserConfigContainer(uid, settings.whitelists[uid])], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId.startsWith('wlcmd_user_perm_toggle_')) {
                const uid = interaction.customId.split('_').pop();
                const settings = AntiNuke.getSettings(interaction.guildId);
                Object.keys(settings.whitelists[uid]).forEach(k => settings.whitelists[uid][k] = false);
                interaction.values.forEach(p => settings.whitelists[uid][p] = true);
                AntiNuke.saveSettings(interaction.guildId, settings);
                return await interaction.update({ components: [AntiNukeUI.buildUserConfigContainer(uid, settings.whitelists[uid], true, false)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId.startsWith('wlcmd_user_trustall_')) {
                const uid = interaction.customId.split('_').pop();
                const settings = AntiNuke.getSettings(interaction.guildId);
                const perms = {};
                Object.keys(settings.protections || { anti_ban: true, anti_unban: true, anti_kick: true, anti_bot: true, channel_protection: true, role_protection: true, member_update: true, emoji_sticker: true, guild_settings: true, webhook_security: true, automod_protection: true, guild_events: true, thread_protection: true, invite_protection: true, everyone_ping: true, member_prune: true }).forEach(k => perms[k] = true);
                AntiNuke.saveWhitelistUser(interaction.guildId, uid, perms);
                return await interaction.update({ components: [AntiNukeUI.buildUserConfigContainer(uid, perms, true, false)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId.startsWith('wlcmd_user_clearall_')) {
                const uid = interaction.customId.split('_').pop();
                const settings = AntiNuke.getSettings(interaction.guildId);
                const perms = {};
                Object.keys(settings.protections || { anti_ban: true, anti_unban: true, anti_kick: true, anti_bot: true, channel_protection: true, role_protection: true, member_update: true, emoji_sticker: true, guild_settings: true, webhook_security: true, automod_protection: true, guild_events: true, thread_protection: true, invite_protection: true, everyone_ping: true, member_prune: true }).forEach(k => perms[k] = false);
                AntiNuke.saveWhitelistUser(interaction.guildId, uid, perms);
                return await interaction.update({ components: [AntiNukeUI.buildUserConfigContainer(uid, perms, true, false)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId.startsWith('wlcmd_user_remove_')) {
                const uid = interaction.customId.split('_').pop();
                const settings = AntiNuke.getSettings(interaction.guildId);
                delete settings.whitelists[uid];
                settings.whitelist = (settings.whitelist || []).filter(id => id !== uid);
                AntiNuke.saveSettings(interaction.guildId, settings);
                const embed = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> <@${uid}> removed from whitelist.`));
                return await interaction.update({ components: [embed], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'antinuke_punishment_select') {
                const s = AntiNuke.getSettings(interaction.guildId);
                s.punishment = interaction.values[0];
                AntiNuke.saveSettings(interaction.guildId, s);
                return await interaction.update({ components: [AntiNukeUI.buildPunishmentContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'antinuke_extraowner_select') {
                if (interaction.user.id !== interaction.guild.ownerId && !interaction.isOwner) {
                    return interaction.reply({
                        components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> Only the **Server Owner** can manage Extra Owners.'))],
                        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
                    });
                }
                const uid = interaction.values[0]; if (uid === 'none') return;
                return await interaction.update({ components: [AntiNukeUI.buildExtraOwnerConfigContainer(interaction.guild, uid)], flags: MessageFlags.IsComponentsV2 });
            }

            // --- AUTOMOD SELECT MENU HANDLERS ---
            if (interaction.customId === 'automod_toggle_select') {
                if (!AntiMod.isAdmin(interaction.member)) return;
                const s = AntiMod.getSettings(interaction.guildId);
                Object.keys(s.protections).forEach(k => s.protections[k] = false);
                interaction.values.forEach(v => s.protections[v] = true);
                AntiMod.saveSettings(interaction.guildId, s);
                return await interaction.update({ components: [AntiModUI.buildModulesContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'automod_punishment_select') {
                if (!AntiMod.isAdmin(interaction.member)) return;
                const s = AntiMod.getSettings(interaction.guildId);
                s.punishment = interaction.values[0];
                AntiMod.saveSettings(interaction.guildId, s);
                return await interaction.update({ components: [AntiModUI.buildPunishmentContainer(s)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'automod_whitelist_remove_user') {
                if (!AntiMod.isAdmin(interaction.member)) return;
                const uid = interaction.values[0]; if (uid === 'none') return;
                const s = AntiMod.getSettings(interaction.guildId);
                s.whitelist.users = s.whitelist.users.filter(id => id !== uid);
                AntiMod.saveSettings(interaction.guildId, s);
                return await interaction.update({ components: [AntiModUI.buildWhitelistContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'automod_blacklist_remove_select') {
                if (!AntiMod.isAdmin(interaction.member)) return;
                const wordToRemove = interaction.values[0];
                const s = AntiMod.getSettings(interaction.guildId);
                s.blacklistWords = (s.blacklistWords || []).filter(w => w.toLowerCase() !== wordToRemove.toLowerCase());
                AntiMod.saveSettings(interaction.guildId, s);
                return await interaction.update({ components: [AntiModUI.buildBlacklistContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
            }
        }

        if (interaction.isUserSelectMenu()) {
            if (interaction.customId.startsWith('role_pick_user_')) return await interaction.update({ components: [RoleUI.buildRolePicker(interaction.customId.split('_').pop(), 'user', interaction.values[0])], flags: MessageFlags.IsComponentsV2 });
            if (interaction.customId === 'antinuke_whitelist_add_user') {
                const s = AntiNuke.getSettings(interaction.guildId);
                if (!s.whitelists[interaction.values[0]]) {
                    const perms = {};
                    Object.keys(s.protections).forEach(k => perms[k] = false);
                    s.whitelists[interaction.values[0]] = perms;
                    if (!s.whitelist.includes(interaction.values[0])) s.whitelist.push(interaction.values[0]);
                    AntiNuke.saveSettings(interaction.guildId, s);
                }
                return await interaction.update({ components: [AntiNukeUI.buildUserConfigContainer(interaction.values[0], s.whitelists[interaction.values[0]])], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'antinuke_extraowner_add_user') {
                const isMainOwner = interaction.user.id === interaction.guild.ownerId || interaction.isOwner;
                if (!isMainOwner) {
                    return interaction.reply({
                        components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> Only the **Server Owner** can manage Extra Owners.'))],
                        flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
                    });
                }
                const s = AntiNuke.getSettings(interaction.guildId);
                if (!s.extraowners.includes(interaction.values[0])) { s.extraowners.push(interaction.values[0]); AntiNuke.saveSettings(interaction.guildId, s); }
                return await interaction.update({ components: [AntiNukeUI.buildExtraOwnersContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'automod_whitelist_add_user') {
                if (!AntiMod.isAdmin(interaction.member)) return;
                const s = AntiMod.getSettings(interaction.guildId);
                if (!s.whitelist.users.includes(interaction.values[0])) {
                    s.whitelist.users.push(interaction.values[0]);
                    AntiMod.saveSettings(interaction.guildId, s);
                }
                return await interaction.update({ components: [AntiModUI.buildWhitelistContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
            }
        }

        if (interaction.isRoleSelectMenu()) {
            if (interaction.customId.startsWith('autorole_select_')) {
                const type = interaction.customId.replace('autorole_select_', '');
                const roleId = interaction.values[0];
                const AutoRole = require('../utils/autorole');
                const AutoRoleCmd = require('../commands/autorole');
                const settings = AutoRole.getSettings(interaction.guildId);

                if (settings.roles[type].includes(roleId)) {
                    settings.roles[type] = settings.roles[type].filter(id => id !== roleId);
                } else {
                    settings.roles[type].push(roleId);
                }

                AutoRole.saveSettings(interaction.guildId, settings);
                return await interaction.update({
                    components: [AutoRoleCmd.buildDashboard(interaction.guild, settings)],
                    flags: MessageFlags.IsComponentsV2
                });
            }

            if (interaction.customId.startsWith('role_pick_role_')) {
                const parts = interaction.customId.split('_');
                return await interaction.update({ components: [RoleUI.buildRoleConfirmation(parts[3], parts[4], interaction.values[0], parts[5] || null)], flags: MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId === 'ytverify_role_select') {
                const settings = db.get('yt-verify', interaction.guildId);
                settings.roleId = interaction.values[0];
                db.set('yt-verify', interaction.guildId, settings);
                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Verification Role set to <@&${settings.roleId}>**`));
                if (interaction.message) await interaction.message.edit({ components: [YTVerifyUI.buildDashboard(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                return await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }
        }

        if (interaction.isChannelSelectMenu()) {
            if (interaction.customId === 'antibot_select_add') {
                try {
                    if (!interaction.member.permissions.has('Administrator') && interaction.user.id !== interaction.guild.ownerId) {
                        return interaction.reply({ content: 'Unauthorized', ephemeral: true });
                    }
                    const selected = interaction.values;
                    let channels = db.get('antibot_chat', interaction.guildId, []);
                    selected.forEach(c => {
                        if (!channels.includes(c)) channels.push(c);
                    });
                    db.set('antibot_chat', interaction.guildId, channels);
                    const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Anti-Bot Chat:** Successfully updated protected channels.`));
                    return interaction.update({ components: [con], flags: MessageFlags.IsComponentsV2 });
                } catch (error) {
                    console.error('[ANTIBOT ERROR]', error);
                    const errorMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Error:** ${error.message}`));
                    return interaction.reply({ components: [errorMsg], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
            }

            if (interaction.customId.startsWith('greet_channel_select_')) {
                const slotId = interaction.customId.split('_').pop();
                const settings = db.get('welcomer', interaction.guildId);
                const target = slotId === 'leave' ? settings.leave : settings.slots[slotId];
                target.channelId = interaction.values[0];
                db.set('welcomer', interaction.guildId, settings);

                const label = slotId === 'leave' ? 'Goodbye' : `Welcome ${slotId}`;
                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **${label} channel set to <#${target.channelId}>**`));
                return await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'boostui_channel_select') {
                const BoostUI = require('../utils/boostUI');
                const channelId = interaction.values[0];
                const settings = db.get('boost_ui_state', interaction.user.id, { mode: 'CV2', target: 'channel', channelId: null, config: { Embed: {}, CV2: {} } });
                settings.channelId = channelId;
                db.set('boost_ui_state', interaction.user.id, settings);

                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Channel Set:** Target updated to <#${channelId}>.`));
                await interaction.update({ components: [success], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

                // Try to edit original message
                if (interaction.message.reference?.messageId) {
                    try {
                        const msg = await interaction.channel.messages.fetch(interaction.message.reference.messageId);
                        if (msg) await msg.edit({ components: [BoostUI.buildEmbedDashboard(settings)], flags: MessageFlags.IsComponentsV2 });
                    } catch (e) { }
                }
                return;
            }

            if (interaction.customId === 'greet_ping_role_select') {
                const settings = db.get('welcomer', interaction.guildId);
                settings.pingRole = interaction.values[0];
                db.set('welcomer', interaction.guildId, settings);
                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Ping Role set to <@&${settings.pingRole}>**`));
                return await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'antinuke_log_channel_select') {
                const s = AntiNuke.getSettings(interaction.guildId);
                s.logChannel = interaction.values[0];
                AntiNuke.saveSettings(interaction.guildId, s);
                return await interaction.update({ components: [AntiNukeUI.buildLogsContainer(interaction.guild, s)], flags: MessageFlags.IsComponentsV2 });
            }
            if (interaction.customId === 'embed_channel_select') {
                try {
                    const settings = db.get('embed_creator', interaction.user.id, {
                        mode: 'Embed',
                        channelId: null,
                        config: { Embed: {}, CV2: {} }
                    });
                    settings.channelId = interaction.values[0];
                    db.set('embed_creator', interaction.user.id, settings);

                    const EmbedUI = require('../utils/embedUI');
                    const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Target channel set to <#${settings.channelId}>**`));
                    return await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                } catch (error) {
                    console.error('[EMBED SELECT ERROR]', error);
                }
            }

            if (interaction.customId.startsWith('devlog_select_')) {
                if (!isBotOwner) {
                    const err = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### 🛡️ Developer Only`),
                        new TextDisplayBuilder().setContent(`Only the bot developer can interact with this panel.`)
                    );
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }
                const type = interaction.customId.split('_').pop(); // global or reports
                const globalSettings = db.get('logging', 'global', { dev: null, reports: null });

                if (type === 'global') globalSettings.dev = interaction.values[0];
                else globalSettings.reports = interaction.values[0];

                db.set('logging', 'global', globalSettings);

                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Global ${type === 'global' ? 'Logs' : 'Reports'} channel set to <#${interaction.values[0]}>**`));
                return await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            if (interaction.customId.startsWith('ytverify_channel_select_')) {
                const type = interaction.customId.split('_').pop();
                const settings = db.get('yt-verify', interaction.guildId);
                const fieldMap = { 'channel': 'channelId', 'review': 'reviewChannelId', 'logs': 'logChannelId' };
                settings[fieldMap[type]] = interaction.values[0];
                db.set('yt-verify', interaction.guildId, settings);

                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **${type.charAt(0).toUpperCase() + type.slice(1)} channel set to <#${interaction.values[0]}>**`));
                if (interaction.message) await interaction.message.edit({ components: [YTVerifyUI.buildDashboard(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                return await interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }
        }
    }
};

/**
 * Global helper to handle text input via collector (Pic 4 style)
 */
async function handleInputCollector(interaction, promptText, onCollect) {
    const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
    const feedback = new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent(promptText),
        new TextDisplayBuilder().setContent(`\n-# Variables: {user} {user_name} {server_name} {server_membercount} {user_createdate}`)
    );

    await interaction.reply({ components: [feedback], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });

    const filter = m => m.author.id === interaction.user.id;
    const collector = interaction.channel.createMessageCollector({ filter, time: 120000, max: 1 });

    collector.on('collect', async m => {
        try {
            await onCollect(m.content);
            if (m.deletable) await m.delete().catch(() => { });
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1497176197879169145> **Update Successful:** Your changes have been saved.`));
            await interaction.editReply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        } catch (err) {
            const error = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1495411595856056480> **Technical Error:** ${err.message}`));
            await interaction.editReply({ components: [error], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }
    });

    collector.on('end', collected => {
        if (collected.size === 0) {
            interaction.editReply({
                components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1495411595856056480> **Timed Out:** You didn\'t provide input within 2 minutes.'))],
                flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
            }).catch(() => { });
        }
    });
}

async function updatePlayerUI(interaction, player, isPaused = null) {
    const { buildPlayerPayload, buildNowPlayingContainer } = require('../utils/playerUI');

    // Explicitly detect if this interaction came from a Now Playing (nop) message
    const isCompact = interaction.customId?.startsWith('nop_');

    const con = isCompact ? buildNowPlayingContainer(player, isPaused) : await buildPlayerPayload(player, isPaused, false);

    if (!con) return;

    try {
        const payload = isCompact ? { components: [con], flags: MessageFlags.IsComponentsV2 } : con;
        player.data.lastPayloadJSON = JSON.stringify(payload);

        if (interaction.isButton() && !interaction.replied && !interaction.deferred) {
            await interaction.update(payload);
        } else {
            if (interaction.replied || interaction.deferred) {
                await interaction.editReply(payload).catch(() => { });
            } else if (player.data.playerMessage) {
                await player.data.playerMessage.edit(payload).catch(() => { });
            }
        }
    } catch (e) { }
}
