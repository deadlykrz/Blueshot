const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    ThumbnailBuilder,
    MessageFlags,
    SeparatorBuilder,
    SectionBuilder,
    PermissionFlagsBits,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('userinfo')
        .setDescription('Displays detailed information about a user')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The user to get info about')
                .setRequired(false)
        ),

    async execute(interaction) {
        const user = interaction.options.getUser('target') || interaction.user;
        const member = interaction.options.getMember('target') || interaction.member;
        const author = interaction.user;

        // Fetch full user for banner and high-res data
        const fullUser = await interaction.client.users.fetch(user.id, { force: true });

        const createdAt = Math.floor(user.createdTimestamp / 1000);
        const joinedAt = member ? Math.floor(member.joinedTimestamp / 1000) : null;

        const getMainContainer = () => {
            const container = new ContainerBuilder();

            // Header
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`### \`${user.username}'s\` Info\n-# Requested by ${author.username} · <t:${Math.floor(Date.now() / 1000)}:t>`));
            container.addSeparatorComponents(new SeparatorBuilder().setDivider(true));

            // Fetch Bot Rank & Emoji
            const db = require('../utils/database');
            const botProfile = db.get('bot_profiles', user.id, { rank: 'User' });
            const botRank = botProfile.rank || 'User';
            
            const rankEmojis = {
                'Owner': '<a:Owner:1495410972322566144>',
                'Developer': '<a:cyanbadge:1562333938507186237>',
                'Admin': '🛡️',
                'Staff': '👔',
                'VIP': '💎',
                'User': '👤'
            };
            const rankEmoji = rankEmojis[botRank] || '👤';

            // General Section
            const generalSection = new SectionBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `**__General__**\n` +
                    `> **Name :** ${user.globalName || user.displayName}\n` +
                    `> **Username :** ${user.username}\n` +
                    `> **ID :** ${user.id}\n` +
                    `> **Bot Rank :** ${rankEmoji} \`${botRank}\` \n` +
                    `> **Nickname :** ${member?.nickname || "None"}\n` +
                    `> **Is Bot :** ${user.bot ? "Yes" : "No"}\n` +
                    `> **Account Created :** <t:${createdAt}:R>\n` +
                    (joinedAt ? `> **Server Joined :** <t:${joinedAt}:R>` : "")
                ))
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ size: 1024, extension: 'png' })));

            container.addSectionComponents(generalSection);

            if (member) {
                // Roles Section
                const roles = member.roles.cache.filter(r => r.name !== "@everyone").sort((a, b) => b.position - a.position);
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `**__Roles__**\n` +
                    `> **Top Role :** ${member.roles.highest.id === interaction.guild.id ? "@everyone" : member.roles.highest}\n` +
                    `> **Total Roles :** ${roles.size}`
                ));

                // Presence Section
                const customStatus = member.presence?.activities.find(a => a.type === 4);
                const customText = customStatus ? `${customStatus.emoji ? customStatus.emoji.toString() + " " : ""}${customStatus.state || ""}` : "None";
                const device = member.presence?.clientStatus ? Object.keys(member.presence.clientStatus).map(s => s.charAt(0).toUpperCase() + s.slice(1)).join(", ") : "None";

                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `**__Presence__**\n` +
                    `> **Status :** ${member.presence?.status ? member.presence.status.charAt(0).toUpperCase() + member.presence.status.slice(1) : "Offline"}\n` +
                    `> **Custom :** ${customText}\n` +
                    `> **Device :** ${device}`
                ));

                // Extras Section
                const voiceChannel = member.voice.channel;
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `**__Extras__**\n` +
                    `> **Boosting :** ${member.premiumSince ? "Yes" : "No"}\n` +
                    `> **In VC :** ${voiceChannel ? voiceChannel.name : "No"}`
                ));

                // Key Perms Section
                const importantPerms = [
                    { flag: PermissionFlagsBits.Administrator, name: "Administrator" },
                    { flag: PermissionFlagsBits.ManageGuild, name: "Manage Guild" },
                    { flag: PermissionFlagsBits.ManageRoles, name: "Manage Roles" },
                    { flag: PermissionFlagsBits.ManageChannels, name: "Manage Channels" },
                    { flag: PermissionFlagsBits.ManageMessages, name: "Manage Messages" },
                    { flag: PermissionFlagsBits.ManageWebhooks, name: "Manage Webhooks" },
                    { flag: PermissionFlagsBits.ManageNicknames, name: "Manage Nicknames" },
                    { flag: PermissionFlagsBits.ManageEmojisAndStickers, name: "Manage Emojis" },
                    { flag: PermissionFlagsBits.KickMembers, name: "Kick Members" },
                    { flag: PermissionFlagsBits.BanMembers, name: "Ban Members" },
                    { flag: PermissionFlagsBits.MentionEveryone, name: "Mention Everyone" }
                ];
                const keyPerms = importantPerms.filter(p => member.permissions.has(p.flag)).map(p => `**${p.name}**`).join(", ");

                if (keyPerms) {
                    container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                        `**__Key Perms__**\n` +
                        `> ${keyPerms}`
                    ));
                }

                // Acknowledgement Section
                let acknowledgement = "Member";
                if (interaction.guild.ownerId === user.id) acknowledgement = "Server Owner";
                else if (member.permissions.has(PermissionFlagsBits.Administrator)) acknowledgement = "Server Admin";
                else if (member.permissions.has(PermissionFlagsBits.ManageMessages)) acknowledgement = "Server Moderator";

                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `**__Acknowledgement__**\n` +
                    `> ${acknowledgement}`
                ));
            }

            return container;
        };

        const getAvatarContainer = () => {
            const avatarURL = user.displayAvatarURL({ size: 1024, extension: 'png' });
            return new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${user.username}'s Avatar`))
                .addSeparatorComponents(new SeparatorBuilder())
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`[\`Download\`](${avatarURL})`))
                .addSeparatorComponents(new SeparatorBuilder())
                .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(avatarURL)))
                .addSeparatorComponents(new SeparatorBuilder());
        };

        const getBannerContainer = () => {
            const bannerURL = fullUser.bannerURL({ size: 1024, extension: 'png' });
            return new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ${user.username}'s Banner`))
                .addSeparatorComponents(new SeparatorBuilder())
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`[\`Download\`](${bannerURL})`))
                .addSeparatorComponents(new SeparatorBuilder())
                .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(bannerURL)))
                .addSeparatorComponents(new SeparatorBuilder());
        };

        const getButtons = (view) => {
            const row = new ActionRowBuilder();
            if (view === 'main') {
                row.addComponents(new ButtonBuilder().setCustomId('view_avatar').setLabel('Avatar').setStyle(ButtonStyle.Secondary));
                if (fullUser.bannerURL()) row.addComponents(new ButtonBuilder().setCustomId('view_banner').setLabel('Banner').setStyle(ButtonStyle.Secondary));
            } else {
                row.addComponents(new ButtonBuilder().setCustomId('back').setLabel('Back').setStyle(ButtonStyle.Primary));
            }
            return row;
        };

        const response = await interaction.reply({
            components: [getMainContainer(), getButtons('main')],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        });

        const collector = response.createMessageComponentCollector({ filter: i => i.user.id === interaction.user.id, time: 60000 });

        collector.on('collect', async (i) => {
            await i.deferUpdate().catch(() => { });
            if (i.customId === 'view_avatar') await interaction.editReply({ components: [getAvatarContainer(), getButtons('avatar')] });
            else if (i.customId === 'view_banner') await interaction.editReply({ components: [getBannerContainer(), getButtons('banner')] });
            else if (i.customId === 'back') await interaction.editReply({ components: [getMainContainer(), getButtons('main')] });
        });

        collector.on('end', () => {
            interaction.editReply({ components: [getMainContainer()] }).catch(() => { });
        });
    },
};
