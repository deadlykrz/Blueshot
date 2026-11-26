const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("dislike")
        .setDescription("Remove the currently playing song from your liked songs list"),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guildId);
        if (!player || !player.currentTrack) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **There is no song currently playing.**`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        const track = player.currentTrack;
        const likedSongs = interaction.client.db.get('liked_songs', interaction.user.id, []);

        const initialLength = likedSongs.length;
        const filtered = likedSongs.filter(t => (t.info.uri !== track.info.uri && t.info.identifier !== track.info.identifier));

        if (filtered.length === initialLength) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **This song is not in your liked list.**`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        interaction.client.db.set('liked_songs', interaction.user.id, filtered);

        const { SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
        const success = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <a:broken_heart:1562334137803874374> Removed from Liked Songs`))
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> **${track.info.title}**\n> -# Removed from your personal library`));

        return interaction.reply({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
    }
};
