const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ChannelType,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');
const { buildSetupEmbed } = require('../utils/ticketUI');

const { buildManageDashboard } = require('../utils/ticketUI');
const { getSettings } = require('../utils/ticketData');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ticket')
        .setDescription('Ticket system management')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName('setup')
                .setDescription('Open the ticket management dashboard')
        ),

    async execute(interaction) {
        try {
            const { buildMainManageDashboard } = require('../utils/ticketUI');
            const { getSettings } = require('../utils/ticketData');

            const settings = getSettings(interaction.guild.id);
            const container = buildMainManageDashboard(settings);


            // If interaction has options, ensure it's the 'setup' subcommand (for future scaling)
            if (interaction.options && typeof interaction.options.getSubcommand === 'function') {
                const sub = interaction.options.getSubcommand(false);
                if (sub && sub !== 'setup') return;
            }

            // For prefix commands (interactionMock), we want to send to channel
            if (interaction.isMock) {
                await interaction.channel.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
                return;
            }

            await interaction.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2
            });
        } catch (error) {
            console.error(error);
            await interaction.reply({ content: 'Failed to open ticket management.', ephemeral: true });
        }
    }
};

