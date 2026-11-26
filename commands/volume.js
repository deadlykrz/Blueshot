const {
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags
} = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("volume")
        .setDescription("Adjust the music playback volume")
        .addIntegerOption(option =>
            option.setName("amount")
                .setDescription("Volume level (0-150)")
                .setMinValue(0)
                .setMaxValue(150)
                .setRequired(false)
        ),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);

        if (!player || !player.currentTrack) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Play a song first.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const amount = interaction.options.getInteger("amount");

        if (amount !== null) {
            await player.setVolume(amount);
            const container = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Volume Updated:** \`${amount}%\``));
            return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
        }

        const createVolumeContainer = (v) => {
            const display = new TextDisplayBuilder().setContent(`### <:info:1562333958090399816> Volume Control\n> Current Volume: \`${v}%\``);
            
            const buttons = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("vol_down").setEmoji('<:voldown:1497176231018233918>').setStyle(ButtonStyle.Secondary).setDisabled(v <= 0),
                new ButtonBuilder().setCustomId("vol_up").setEmoji('<:volup:1497176251268333919>').setStyle(ButtonStyle.Secondary).setDisabled(v >= 150)
            );

            return new ContainerBuilder().addTextDisplayComponents(display).addActionRowComponents(buttons);
        };

        await interaction.reply({
            components: [createVolumeContainer(player.volume)],
            flags: MessageFlags.IsComponentsV2,
            fetchReply: true
        });

        const msg = await interaction.fetchReply();
        if (!msg) return;

        const collector = msg.createMessageComponentCollector({ filter: i => i.user.id === interaction.user.id, time: 60000 });

        collector.on("collect", async i => {
            await i.deferUpdate().catch(() => { });
            let newVol = player.volume;
            if (i.customId === "vol_up") newVol = Math.min(150, player.volume + 10);
            if (i.customId === "vol_down") newVol = Math.max(0, player.volume - 10);

            await player.setVolume(newVol);
            await interaction.editReply({ components: [createVolumeContainer(newVol)], flags: MessageFlags.IsComponentsV2 });
        });

        collector.on("end", () => {
            const final = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:info:1562333958090399816> Volume Control\n> Final Volume: \`${player.volume}%\``));
            interaction.editReply({ components: [final] }).catch(() => { });
        });
    },
};
