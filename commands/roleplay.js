const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roleplay')
        .setDescription('Enable or disable roleplay commands for the server')
        .addStringOption(option =>
            option.setName('action')
                .setDescription('Enable or disable roleplay commands')
                .setRequired(true)
                .addChoices(
                    { name: 'Enable', value: 'enable' },
                    { name: 'Disable', value: 'disable' }
                )
        )
        .setDefaultMemberPermissions(32), // Manage Server

    async execute(interaction, args) {
        // Permission check for prefix command usage
        if (!interaction.member.permissions.has('ManageGuild') && interaction.user.id !== process.env.OWNER_ID) {
            return interaction.reply({ content: 'You do not have permission to use this command.', flags: MessageFlags.Ephemeral });
        }

        const action = interaction.options ? interaction.options.getString('action') : (args && args[0] ? args[0].toLowerCase() : null);

        if (!action || !['enable', 'disable', 'on', 'off'].includes(action)) {
            const embed = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### <:Zeta_games:1562334116261928992> Roleplay System`),
                    new TextDisplayBuilder().setContent(`Usage: \`?roleplay enable\` or \`?roleplay disable\``)
                );
            return interaction.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 });
        }

        const enabled = ['enable', 'on'].includes(action);
        db.set('roleplay_settings', interaction.guildId, { enabled });

        const statusStr = enabled ? '<:TickYes:1562333941804040233> **Enabled**' : '<:sym_crossCyan:1562333934954610749> **Disabled**';

        const embed = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <:Zeta_games:1562334116261928992> Roleplay System`),
                new TextDisplayBuilder().setContent(`Roleplay commands have been ${statusStr} for this server.`)
            );

        return interaction.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 });
    }
};
