const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('autoplay')
        .setDescription('Toggles autoplay mode for the music player'),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);

        if (!player || !player.currentTrack) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Play a song first.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const autoplay = player.data.autoplayEnabled || false;
        player.data.autoplayEnabled = !autoplay;
        
        // Persist to database
        await interaction.client.db.set('music_settings', interaction.guild.id, { autoplay: player.data.autoplayEnabled });

        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Autoplay mode set to \`${player.data.autoplayEnabled ? 'Enabled' : 'Disabled'}\`.**`));

        return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    },
};
