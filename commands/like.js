const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("like")
        .setDescription("Add the currently playing song to your liked songs list"),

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

        const isAlreadyLiked = likedSongs.some(t => (t.info.uri === track.info.uri || t.info.identifier === track.info.identifier));
        
        if (isAlreadyLiked) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **You have already liked this song!**`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        // We save the entire track object so we don't have to re-resolve it later!
        likedSongs.push(track);

        if (likedSongs.length > 100) {
            likedSongs.shift(); // Max 100 liked songs to prevent huge DB rows
        }

        interaction.client.db.set('liked_songs', interaction.user.id, likedSongs);

        const success = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <a:heart_blue:1562334077905014844> Added to Liked Songs`))
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`> **${track.info.title}**\n> -# Saved to your personal library`)
            );
        return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    }
};
