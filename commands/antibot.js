const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('antibot')
        .setDescription('Configure channels where other bots are forbidden from sending messages')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(sub => sub.setName('add').setDescription('Open the Anti-Bot Add panel'))
        .addSubcommand(sub => sub.setName('remove').setDescription('Open the Anti-Bot Remove panel'))
        .addSubcommand(sub => sub.setName('list').setDescription('List all Anti-Bot Chat channels'))
        .addSubcommand(sub => sub.setName('help').setDescription('View Anti-Bot help menu')),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator) && interaction.user.id !== interaction.guild.ownerId) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> Unauthorized Access`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        let subcommand = null;

        if (interaction.options) {
            subcommand = interaction.options.getSubcommand(false);
        } else if (interaction.isMock) {
            const args = interaction.originalMessage.content.trim().split(/ +/);
            subcommand = args[1] ? args[1].toLowerCase() : 'help';
        }

        if (!subcommand) subcommand = 'help';

        const db = require('../utils/database');
        const channels = db.get('antibot_chat', interaction.guildId, []);

        if (subcommand === 'help') {
            const prefix = process.env.PREFIX || '?';
            const con = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## <:bots:1562334091590762556> Anti-Bot Commands`))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`These commands are available via slash \`/\` or prefix \`${prefix}\`:`))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(
                    `* \`${prefix}antibot add\` - Open panel to select channels for anti-bot protection\n` +
                    `* \`${prefix}antibot remove\` - Open panel to remove channels from protection\n` +
                    `* \`${prefix}antibot list\` - List all protected anti-bot channels\n` +
                    `* \`${prefix}antibot help\` - Show this help menu`
                ));
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'add') {
            const { ActionRowBuilder, ChannelSelectMenuBuilder, ChannelType } = require('discord.js');
            const row = new ActionRowBuilder().addComponents(
                new ChannelSelectMenuBuilder()
                    .setCustomId('antibot_select_add')
                    .setPlaceholder('Select channels to protect...')
                    .setMinValues(1)
                    .setMaxValues(25)
                    .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
            );
            const con = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## <:bots:1562334091590762556> Anti-Bot Security`))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Select channels below to restrict other bots.`))
                .addActionRowComponents(row);
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'remove') {
            if (channels.length === 0) {
                const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> No Protected Channels`));
                return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }
            const { ActionRowBuilder, StringSelectMenuBuilder } = require('discord.js');
            const options = channels.map(c => {
                const chan = interaction.guild.channels.cache.get(c);
                return { label: chan ? chan.name : `Unknown (${c})`, value: c };
            });

            const validOptions = options.slice(0, 25);
            const row = new ActionRowBuilder().addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('antibot_select_remove')
                    .setPlaceholder('Select channels to unprotect...')
                    .setMinValues(1)
                    .setMaxValues(validOptions.length)
                    .addOptions(validOptions)
            );
            const con = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## <:bots:1562334091590762556> Remove Security`))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`Select channels to remove their anti-bot protection.`))
                .addActionRowComponents(row);
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        // List
        if (channels.length === 0) {
            const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> No Protected Channels\nThere are no channels configured for Anti-Bot protection.`));
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        const list = channels.map(c => `> <#${c}>`).join('\n');
        const con = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## <:bots:1562334091590762556> Protected Channels`))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(list));
        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    }
};
