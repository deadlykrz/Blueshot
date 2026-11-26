const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    MessageFlags,
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('pause')
        .setDescription('Pause the current music playback'),
    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);

        if (!player || !player.currentTrack) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Play a song first.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (player.isPaused) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:info:1562333958090399816> **Music is already paused.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        player.pause(true);
        if (interaction.client.voiceHealth?.updateVoiceStatus) interaction.client.voiceHealth.updateVoiceStatus(player, true);
        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Paused [${player.currentTrack.info.title}](${player.currentTrack.info.uri})**`));

        return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    },
};
