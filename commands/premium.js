const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, ButtonBuilder, ButtonStyle, ActionRowBuilder, SectionBuilder, SeparatorBuilder, SeparatorSpacingSize, ThumbnailBuilder } = require('discord.js');
const Premium = require('../utils/premium');
const NoPrefix = require('../utils/noprefix');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('premium')
        .setDescription('Manage The Blueshot subscriptions (Bot Developer Only).')
        .addSubcommand(sub => sub.setName('add').setDescription('Provision premium access for a user.').addUserOption(opt => opt.setName('user').setDescription('The user to grant premium to').setRequired(true)))
        .addSubcommand(sub => sub.setName('remove').setDescription('Revoke premium access from a user.').addUserOption(opt => opt.setName('user').setDescription('The user to remove').setRequired(true)))
        .addSubcommand(sub => sub.setName('activate').setDescription('Activate premium for a server.').addStringOption(opt => opt.setName('server_id').setDescription('The ID of the server (Defaults to current)').setRequired(false)))
        .addSubcommand(sub => sub.setName('revoke').setDescription('Revoke premium from a server.').addStringOption(opt => opt.setName('server_id').setDescription('The ID of the server (Defaults to current)').setRequired(false)))
        .addSubcommand(sub => sub.setName('status').setDescription('Check premium subscription status.'))
        .addSubcommand(sub => sub.setName('list').setDescription('View all premium users and servers (Bot Developer Only).')),

    allowNoSubcommand: true,

    async execute(interaction) {
        let sub = null;
        try { sub = interaction.options.getSubcommand(); } catch (e) { }

        // --- PUBLIC: STATUS ---
        if (sub === 'status' || !sub) {
            const guildPremium = Premium.getGuildStatus(interaction.guildId);
            const userPremium = Premium.getUserStatus(interaction.user.id);
            const npData = NoPrefix.getData(interaction.user.id);
            const isDev = db.isDeveloper(interaction.user.id);

            const statusPayload = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## <:feather:1562333972971913307> Premium Status\n` +
                                `**<a:blackdot:1562333984179097611> Subscription Details:**\n` +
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

            return interaction.reply({ components: [statusPayload], flags: MessageFlags.IsComponentsV2 });
        }

        // --- RESTRICTED: DEVELOPER COMMANDS ---
        const isAdmin = db.isAdminOrHigher(interaction.user.id);
        if (!isAdmin) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> This action is restricted to **Bot Admins**, **Developers**, or the **Bot Owner**.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // 1. User Add (Interactive)
        if (sub === 'add') {
            const user = interaction.options.getUser('user');
            const con = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## <a:premium:1562333991015813142> Premium Access \n` +
                                `› **Target Identity**\n` +
                                `└ **${user.tag}** (\`${user.id}\`)\n\n` +
                                `Select the duration:`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ extension: 'png', size: 1024 })))
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2))
                .addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`prem_add_1_${user.id}`).setLabel('24 Hours').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`prem_add_7_${user.id}`).setLabel('7 Days').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`prem_add_30_${user.id}`).setLabel('30 Days').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`prem_add_life_${user.id}`).setLabel('Prime').setStyle(ButtonStyle.Primary)
                    )
                );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        // 2. User Remove
        if (sub === 'remove') {
            const user = interaction.options.getUser('user');
            Premium.removePremiumUser(user.id);
            const success = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `### <a:premium:1562333991015813142> Premium Revoked\n` +
                                `› **Action:** User Premium Removed\n` +
                                `› **Target:** **${user.tag}**`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ extension: 'png', size: 1024 })))
                );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }

        // 3. Guild Activate (Interactive)
        if (sub === 'activate') {
            const targetId = (interaction.options.getString('server_id') || interaction.guildId).replace(/[^0-9]/g, '');
            const targetGuild = interaction.client.guilds.cache.get(targetId);
            const con = new ContainerBuilder()
                .addSectionComponents(
                    new SectionBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(
                                `## <a:premium:1562333991015813142> Grant Guild Premium\n` +
                                `› **Target Server**\n` +
                                `└ \`${targetId}\` ${targetGuild ? `(**${targetGuild.name}**)` : ''}\n\n` +
                                `Select the duration:`
                            )
                        )
                        .setThumbnailAccessory(new ThumbnailBuilder().setURL(targetGuild?.iconURL({ extension: 'png', size: 1024 }) || interaction.client.user.displayAvatarURL()))
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2))
                .addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId(`prem_guild_1_${targetId}`).setLabel('24 Hours').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`prem_guild_7_${targetId}`).setLabel('7 Days').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`prem_guild_30_${targetId}`).setLabel('30 Days').setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder().setCustomId(`prem_guild_life_${targetId}`).setLabel('Prime').setStyle(ButtonStyle.Primary)
                    )
                );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        // 4. Guild Revoke
        if (sub === 'revoke') {
            const targetId = (interaction.options.getString('server_id') || interaction.guildId).replace(/[^0-9]/g, '');
            Premium.removePremiumGuild(targetId);
            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <a:premium:1562333991015813142> Premium Removed`),
                new TextDisplayBuilder().setContent(`› **Action:** Guild Premium Re,oved\n› **Target:** \`${targetId}\``)
            );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }
        // 5. List Premium
        if (sub === 'list') {
            await interaction.deferReply({ flags: MessageFlags.Ephemeral });
            const payload = await module.exports.generateListPage('user', 1, interaction.client);
            return interaction.editReply(payload);
        }
    },

    async generateListPage(type, page, client) {
        const db = require('../utils/database');
        
        let allIds = db.getAllKeysForModule(type === 'user' ? 'premium_user' : 'premium_guild');
        // Filter out expired and sort by ID just to be consistent
        let validEntries = [];
        for (const id of allIds) {
            const data = db.get(type === 'user' ? 'premium_user' : 'premium_guild', id, null);
            if (data) {
                if (data.expiry !== -1 && data.expiry < Date.now()) {
                    db.delete(type === 'user' ? 'premium_user' : 'premium_guild', id);
                } else {
                    validEntries.push({ id, ...data });
                }
            }
        }
        
        validEntries.sort((a, b) => b.addedAt - a.addedAt);
        
        const itemsPerPage = 10;
        const totalPages = Math.ceil(validEntries.length / itemsPerPage) || 1;
        const currentPage = Math.min(Math.max(page, 1), totalPages);
        
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const currentEntries = validEntries.slice(start, end);
        
        let displayItems = '';
        if (type === 'user') {
            displayItems = currentEntries.map((e, i) => {
                const userObj = client.users.cache.get(e.id);
                const name = userObj ? userObj.tag : 'Unknown User';
                const expiry = e.expiry === -1 ? '**Lifetime**' : `<t:${Math.floor(e.expiry / 1000)}:R>`;
                return `> **${start + i + 1}.** ${name}\n> -# ID: \`${e.id}\` | Expires: ${expiry}`;
            }).join('\n\n');
        } else {
            displayItems = currentEntries.map((e, i) => {
                const guildObj = client.guilds.cache.get(e.id);
                const name = guildObj ? guildObj.name : 'Unknown Server';
                const expiry = e.expiry === -1 ? '**Lifetime**' : `<t:${Math.floor(e.expiry / 1000)}:R>`;
                return `> **${start + i + 1}.** ${name}\n> -# ID: \`${e.id}\` | Expires: ${expiry}`;
            }).join('\n\n');
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <a:premium:1562333991015813142> Premium ${type === 'user' ? 'Users' : 'Guilds'} List (${validEntries.length})`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(displayItems || `> No premium ${type === 'user' ? 'users' : 'guilds'} found.`)
            );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`premium_list_${type}_prev_${currentPage}`).setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 1),
            new ButtonBuilder().setCustomId(`premium_list_switch_${type === 'user' ? 'guild' : 'user'}`).setLabel(`View ${type === 'user' ? 'Guilds' : 'Users'}`).setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(`premium_list_${type}_next_${currentPage}`).setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(currentPage === totalPages)
        );

        return { components: [container, row], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral };
    },

    buildPremiumInfo(interaction) {
        const prefix = process.env.PREFIX || 'v!';
        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <a:cyanbadge:1562333938507186237> The Blueshot Premium`),
                new TextDisplayBuilder().setContent(`Elevate your experience with The Blueshot Premium. \nGet access to exclusive commands and advanced customization.`)
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**Premium Only Commands:**`),
                new TextDisplayBuilder().setContent(`- \`${prefix}botsetup\` : Change bot name, avatar, and banner in this server.`),
                new TextDisplayBuilder().setContent(`- \`${prefix}premium status\` : Check current subscription state.`)
            );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('premium_status_check').setLabel('Check Status').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setLabel('Get Premium').setStyle(ButtonStyle.Link).setURL('https://discord.gg/3HYkqmuVth')
        );

        con.addActionRowComponents(row);
        return con;
    }
};
