const {
    SlashCommandBuilder,
    MessageFlags
} = require("discord.js");

const { buildNowPlayingContainer } = require("../utils/playerUI");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("nowplaying")
        .setDescription("Show the current playing song with visual progress"),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);

        if (!player || !player.currentTrack) {
            const { ContainerBuilder, TextDisplayBuilder } = require('discord.js');
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Play a song first.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const container = buildNowPlayingContainer(player);
        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2
        });

        // Background Refresh (Progress Tracking)
        const interval = setInterval(async () => {
            const p = interaction.client.poru.players.get(interaction.guild.id);
            if (!p || !p.isPlaying) {
                clearInterval(interval);
                return;
            }

            try {
                const refreshed = buildNowPlayingContainer(p);
                await interaction.editReply({
                    components: [refreshed],
                    flags: MessageFlags.IsComponentsV2
                });
            } catch (e) {
                clearInterval(interval);
            }
        }, 10000);

        setTimeout(() => clearInterval(interval), 600000); // 10 Minutes limit
    }
};
