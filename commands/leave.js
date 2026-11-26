const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('leave')
        .setDescription('Leaves the current voice channel'),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);
        const me = interaction.guild.members.me;
        const voiceChannel = me.voice.channel;

        if (!player && !voiceChannel) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **I'm not in any voice channel!**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (player) {
            player.destroy();
        } else if (voiceChannel) {
            // Force disconnect if bot is in VC but no active Poru player (e.g. ghost session)
            interaction.guild.members.me.voice.setChannel(null).catch(() => { });
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Left the voice channel.**`));

        return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    },
};
