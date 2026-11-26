const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, ButtonBuilder, ButtonStyle, ActionRowBuilder, SectionBuilder, SeparatorBuilder, SeparatorSpacingSize, ThumbnailBuilder } = require('discord.js');
const NoPrefix = require('../utils/noprefix');
const Premium = require('../utils/premium');

/**
 * 🚀 The Blueshot | No-Prefix Authorization Hub
 * Ported from Groove-UI for High-Fidelity Access Management
 */

module.exports = {
    data: new SlashCommandBuilder()
        .setName('noprefix')
        .setDescription('Manage No-Prefix whitelist users (Bot Developer Only).')
        .addSubcommand(sub => sub.setName('add').setDescription('Add a user to No-Prefix list.').addUserOption(opt => opt.setName('user').setDescription('The user to add').setRequired(true)))
        .addSubcommand(sub => sub.setName('remove').setDescription('Remove a user from No-Prefix list.').addUserOption(opt => opt.setName('user').setDescription('The user to remove').setRequired(true)))
        .addSubcommand(sub => sub.setName('list').setDescription('List all users with No-Prefix permission.'))
        .addSubcommand(sub => sub.setName('status').setDescription('Check your No-Prefix status.')),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();

        if (sub === 'list') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const payload = await module.exports.generateListPage(1, interaction.client);
            return interaction.editReply(payload);
        }

        const db = require('../utils/database');
        if (sub === 'status') {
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
                                `## <:feather:1562333972971913307> No-Prefix Status\n` +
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

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        // Admin/Developer Only Check for management
        if (!db.isAdminOrHigher(interaction.user.id)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> This action is restricted to **Bot Admins**, **Developers**, or the **Bot Owner**.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const user = interaction.options.getUser('user');

        if (sub === 'add') {
            if (Premium.isPremiumUser(user.id)) {
                const con = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## <:feather:1562333972971913307> No-Prefix Access Exists\n` +
                                    `› **Target Identity**\n` +
                                    `└ **${user.tag}** (\`${user.id}\`)\n\n` +
                                    `The **The Blueshot** subscription us Active, which already includes **No-Prefix**.`
                                )
                            )
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ extension: 'png', size: 1024 })))
                    );
                return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }
            if (NoPrefix.isNoPrefix(user.id)) {
                const con = new ContainerBuilder()
                    .addSectionComponents(
                        new SectionBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(
                                    `## <:un_info:1562333980211282041> No-Prefix Access Exists\n` +
                                    `› **Target Identity**\n` +
                                    `└ **${user.tag}** (\`${user.id}\`)\n\n` +
                                    `This user already possesses **No-Prefix**. No action required.`
                                )
                            )
                            .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ extension: 'png', size: 1024 })))
                    );
                return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            const con = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## <:feather:1562333972971913307> No-Prefix Access\n` +
                                `› **Target Identity**\n` +
                                `└ **${user.tag}** (\`${user.id}\`)\n\n` +
                                `select the duration below:`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ extension: 'png', size: 1024 })))
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2))
                .addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`np_add_1_${user.id}`).setLabel('24 Hours').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`np_add_7_${user.id}`).setLabel('7 Days').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`np_add_30_${user.id}`).setLabel('30 Days').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`np_add_life_${user.id}`).setLabel('Lifetime').setStyle(ButtonStyle.Primary)
                    )
                );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'remove') {
            NoPrefix.removeUser(user.id);
            const success = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## <:sym_crossCyan:1562333934954610749> No-Prefix Removed\n` +
                                `**<a:blackdot:1562333984179097611> Registry Status:**\n` +
                                `› **Target Identity**\n` +
                                `└ **${user.tag}** (\`${user.id}\`)\n\n` +
                                `The user's **No-Prefix** access has been successfully terminated.`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ extension: 'png', size: 1024 })))
                );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }
    },
    
    async generateListPage(page, client) {
        const NoPrefix = require('../utils/noprefix');
        const users = NoPrefix.getAllUsers();
        
        let validEntries = [];
        for (const id of users) {
            const data = NoPrefix.getData(id);
            if (data) {
                if (data.expiry !== -1 && data.expiry < Date.now()) {
                    NoPrefix.removeUser(id);
                } else {
                    validEntries.push({ id, ...data });
                }
            }
        }
        
        validEntries.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
        
        const itemsPerPage = 10;
        const totalPages = Math.ceil(validEntries.length / itemsPerPage) || 1;
        const currentPage = Math.min(Math.max(page, 1), totalPages);
        
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const currentEntries = validEntries.slice(start, end);
        
        const displayItems = currentEntries.map((e, i) => {
            const userObj = client.users.cache.get(e.id);
            const name = userObj ? userObj.tag : 'Unknown User';
            const expiry = e.expiry === -1 ? '**Lifetime**' : `<t:${Math.floor(e.expiry / 1000)}:R>`;
            return `> **${start + i + 1}.** ${name}\n> -# ID: \`${e.id}\` | Expires: ${expiry}`;
        }).join('\n\n');

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <a:Cyan:1562333987836395571> No-Prefix Registry (${validEntries.length})`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(displayItems || `> No authorized users found.`)
            );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`nplist_prev_${currentPage}`).setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 1),
            new ButtonBuilder().setCustomId(`nplist_page`).setLabel(`Page ${currentPage}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
            new ButtonBuilder().setCustomId(`nplist_next_${currentPage}`).setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(currentPage === totalPages)
        );

        return { components: [container, row], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral };
    }
};
