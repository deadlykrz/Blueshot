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
        .setName("loop")
        .setDescription("Change the loop mode")
        .addStringOption(option =>
            option.setName("mode")
                .setDescription("The loop mode (track, queue, or none)")
                .setRequired(true)
                .addChoices(
                    { name: "Track", value: "TRACK" },
                    { name: "Queue", value: "QUEUE" },
                    { name: "None", value: "NONE" }
                )
        ),

    async execute(interaction) {
        const mode = interaction.options.getString("mode");
        const player = interaction.client.poru.players.get(interaction.guild.id);

        if (!player || !player.currentTrack) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Play a song first.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        player.setLoop(mode);

        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Loop mode set to \`${mode.charAt(0) + mode.slice(1).toLowerCase()}\`.**`));

        return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    },
};
