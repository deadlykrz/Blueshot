const {
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    StringSelectMenuBuilder,
    SectionBuilder,
    ThumbnailBuilder
} = require('discord.js');
const db = require('../utils/database');

/**
 * 👑 The Blueshot Team Management Panel
 * Ported from Groove-UI: Enhanced with Hierarchical Staff Ranks
 */

module.exports = {
    data: new SlashCommandBuilder()
        .setName('team')
        .setDescription('Manage the bot team and their ranks.')
        .addSubcommand(sub => sub.setName('panel').setDescription('Open the interactive team management registry.'))
        .addSubcommand(sub => sub.setName('add')
            .setDescription('Sets a user\'s primary rank.')
            .addUserOption(opt => opt.setName('user').setDescription('The user to add').setRequired(true))
            .addStringOption(opt => opt.setName('rank').setDescription('The rank to assign').setRequired(true)
                .addChoices(
                    { name: 'Developer', value: 'Developer' },
                    { name: 'Admin', value: 'Admin' },
                    { name: 'Staff', value: 'Staff' },
                    { name: 'VIP', value: 'VIP' }
                )))
        .addSubcommand(sub => sub.setName('remove')
            .setDescription('Removes a user from the team.')
            .addUserOption(opt => opt.setName('user').setDescription('The user to remove').setRequired(true))),

    category: 'Developer',
    owner: true,

    async execute(interaction) {
        const ownerId = process.env.OWNER_ID;
        const validRanks = ['Owner', 'Developer', 'Admin', 'Staff', 'VIP'];

        const isHardcodedOwner = interaction.user.id === ownerId;
        const userRank = db.get('bot_profiles', interaction.user.id, { rank: 'User' }).rank;
        const isDeveloper = isHardcodedOwner || userRank === 'Developer' || userRank === 'Owner';

        // Only hardcoded owner or registered bot developers/owners can use the team commands
        if (!isDeveloper) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Access Denied:** Only bot Developers and the Bot Owner can manage the bot team.')
            );
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'panel') {
            return await this.sendPanel(interaction, isDeveloper);
        }

        if (subcommand === 'add') {
            const targetUser = interaction.options.getUser('user');
            if (!targetUser) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Error:** User not found. Make sure the user is in this guild.')
                );
                return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            let rankName = interaction.options.getString('rank');

            // Normalize rank name
            const normalizedRank = validRanks.find(r =>
                r.toLowerCase() === rankName.toLowerCase() ||
                r.toLowerCase() === rankName.toLowerCase().replace(/s$/, '')
            );

            if (!normalizedRank || normalizedRank === 'Owner') {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Invalid rank. Choose from: ${validRanks.filter(r => r !== 'Owner').join(', ')}`)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            rankName = normalizedRank;

            // Privilege Level Check: Registered Developers can now manage and assign the Developer rank too
            if (rankName === 'Developer' && !isDeveloper) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Privilege Violation:** Only bot Developers and the Bot Owner can assign the **Developer** rank.')
                );
                return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            let profile = db.get('bot_profiles', targetUser.id, { rank: 'User', badges: [], deniedCommands: [], allowedCommands: [] });
            profile.rank = rankName;

            await db.set('bot_profiles', targetUser.id, profile);

            // Automatically grant Lifetime Premium to anyone who joins the bot team
            const Premium = require('../utils/premium');
            Premium.addPremiumUser(targetUser.id, -1);

            const container = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> Registry Updated`),
                new TextDisplayBuilder().setContent(`**${targetUser.tag}** has been granted the **${rankName}** clearance sector.`)
            );
            return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'remove') {
            const targetUser = interaction.options.getUser('user');
            if (!targetUser) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Error:** User not found.')
                );
                return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            const targetRank = db.get('bot_profiles', targetUser.id, { rank: 'User' }).rank;

            // Privilege Level Check: Registered Developers cannot remove the hardcoded Bot Owner
            if (targetUser.id === ownerId) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Privilege Violation:** The hardcoded Bot Owner cannot be demoted.')
                );
                return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            await db.set('bot_profiles', targetUser.id, { rank: 'User', badges: [], deniedCommands: [], allowedCommands: [] });

            // Revoke Premium User status upon demotion/removal from bot team
            const Premium = require('../utils/premium');
            Premium.removePremiumUser(targetUser.id);

            const container = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> Member Demoted`),
                new TextDisplayBuilder().setContent(`**${targetUser.tag}** has been successfully removed from the bot registry.`)
            );
            return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
        }
    },

    async sendPanel(interaction, isDeveloper) {
        const buildMainPage = async () => {
            const allKeys = db.getAllKeysForModule('bot_profiles');
            const rankGroups = {};
            const hierarchy = ['Developer', 'Admin', 'Staff', 'VIP'];
            hierarchy.forEach(r => rankGroups[r] = 0);

            for (const userId of allKeys) {
                const p = db.get('bot_profiles', userId);
                if (rankGroups[p.rank] !== undefined) rankGroups[p.rank]++;
            }

            const rankEmojis = {
                'Developer': '<a:cyanbadge:1562333938507186237>',
                'Admin': '<:admin:1562334019255795722>',
                'Staff': '<:STAFFSPC:1562334022825414696>',
                'VIP': '<:vip:1562334026235121825>'
            };

            const statsList =
                `├ ${rankEmojis.Developer} **Developers** — \`${rankGroups.Developer}\`\n` +
                `├ ${rankEmojis.Admin} **Admins** — \`${rankGroups.Admin}\`\n` +
                `├ ${rankEmojis.Staff} **Staff** — \`${rankGroups.Staff}\`\n` +
                `└ ${rankEmojis.VIP} **VIPs** — \`${rankGroups.VIP}\``;

            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:feather:1562333972971913307> Authority Registry`),
                    new TextDisplayBuilder().setContent(`**Sector:** Global Registry\n**Status:** All systems operational\n\n**Clearance Sectors**\n${statsList}`),
                    new TextDisplayBuilder().setContent(
                        `**Developer Bypasses**\n` +
                        `└ Absolute Control, Engine Access, Overrides`
                    )
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.client.user.displayAvatarURL({ size: 1024, extension: 'png' })));

            const container = new ContainerBuilder()
                .addSectionComponents(section)
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

            const row = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('team_view_category')
                    .setPlaceholder('Explore Staff Ranks...')
                    .addOptions(hierarchy.map(r => ({
                        label: `${r}s [${rankGroups[r]}]`,
                        value: r,
                        emoji: rankEmojis[r]
                    })))
            );

            const components = [container, row];

            // Both the hardcoded owner and registered bot Developers get the Wipe button
            if (isDeveloper) {
                const dangerRow = new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setCustomId('team_reset_all')
                        .setLabel('Wipe Registry')
                        .setStyle(ButtonStyle.Danger)
                        .setEmoji('⚠️')
                );
                components.push(dangerRow);
            }

            return { components };
        };

        const { components } = await buildMainPage();
        const response = await interaction.reply({
            components,
            flags: MessageFlags.IsComponentsV2
        });

        // Use mock interaction user ID fallback if isMock
        const requesterId = interaction.isMock ? interaction.originalMessage.author.id : interaction.user.id;
        const collector = response.createMessageComponentCollector({
            filter: i => i.user.id === requesterId,
            time: 300000
        });

        collector.on('collect', async (i) => {
            if (i.customId === 'team_view_category') {
                const rank = i.values[0];
                const allKeys = db.getAllKeysForModule('bot_profiles');
                const members = [];

                const rankPerms = {
                    'Developer': 'Full Access, No-Prefix, Bypasses, Engine Control',
                    'Admin': 'Staff Commands, Interaction Bypasses, Registry Priority',
                    'Staff': 'Team Credentials, Premium Access, Official Badge',
                    'VIP': 'Priority Status, Recognition Badge, Extended Limits'
                };

                for (const userId of allKeys) {
                    const p = db.get('bot_profiles', userId);
                    if (p.rank === rank) {
                        const u = await interaction.client.users.fetch(userId).catch(() => null);
                        if (u) {
                            members.push(`├ **${u.tag}** (\`${u.id}\`)`);
                        }
                    }
                }

                // If members exist, the last member gets └ instead of ├ for premium styling
                if (members.length > 0) {
                    members[members.length - 1] = members[members.length - 1].replace(/^├/, '└');
                }

                const listCon = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## 📂 Sector: ${rank}s`),
                        new TextDisplayBuilder().setContent(
                            `**Access:** \`${rankPerms[rank]}\`\n\n` +
                            `**Authorized Personnel**\n` +
                            (members.join('\n') || '└ *No personnel detected in this sector.*')
                        )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

                const backBtn = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('team_main_menu').setLabel('Return to Registry').setStyle(ButtonStyle.Secondary)
                );

                await i.update({ components: [listCon, backBtn], flags: MessageFlags.IsComponentsV2 });
            } else if (i.customId === 'team_main_menu') {
                const { components } = await buildMainPage();
                await i.update({ components, flags: MessageFlags.IsComponentsV2 });
            } else if (i.customId === 'team_reset_all') {
                if (!isDeveloper) {
                    const err = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Access Denied:** Only registered Bot Developers and the Owner can wipe the registry.')
                    );
                    return i.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                }

                const allKeys = db.getAllKeysForModule('bot_profiles');
                const Premium = require('../utils/premium');
                for (const k of allKeys) {
                    await db.delete('bot_profiles', k);
                    Premium.removePremiumUser(k);
                }

                const container = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent('### <:TickYes:1562333941804040233> Registry Cleared'),
                    new TextDisplayBuilder().setContent('All team database profiles have been successfully wiped.')
                );

                await i.update({ components: [container], flags: MessageFlags.IsComponentsV2 });
            }
        });
    }
};
