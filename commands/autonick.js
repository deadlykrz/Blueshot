const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('autonick')
        .setDescription('Set a nickname template for new members')
        .addStringOption(opt => opt.setName('template').setDescription('The nickname template (use {user} for username)').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames),

    async execute(interaction) {
        const template = interaction.options.getString('template');

        // Permission Check
        if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageNicknames)) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> Missing Permissions`),
                new TextDisplayBuilder().setContent(`I need the **Manage Nicknames** permission to use Autonick.`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        db.set('autonick', interaction.guildId, template);

        const con = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> Autonick Configured`),
            new TextDisplayBuilder().setContent(`New members will now be nicknamed: \`${template}\``)
        );
        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
