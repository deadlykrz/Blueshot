const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require('discord.js');
const { buildFilterContainer } = require('../utils/filterUI');

/**
 * 🎵 The Blueshot Audio Filter Hub
 * Allows users to apply advanced audio processing to the music stream.
 */

module.exports = {
    data: new SlashCommandBuilder()
        .setName('filters')
        .setDescription('Open the audio filters dashboard'),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);

        if (!player) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **No active music session found.** Please play a song first.`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // Ensure the user is in the same voice channel
        const { channel } = interaction.member.voice;
        if (!channel || channel.id !== player.voiceChannel) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **You must be in my voice channel** to adjust filters.`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const container = buildFilterContainer();
        
        return interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });
    },
};
