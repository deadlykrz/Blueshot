const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("liked")
        .setDescription("View a list of all your liked songs"),

    async execute(interaction) {
        const likedSongs = interaction.client.db.get('liked_songs', interaction.user.id, []);

        if (!likedSongs.length) {
            const { SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");
            const err = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <a:broken_heart:1562334137803874374> No Liked Songs`))
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`> You haven't liked any songs yet.\n> -# Use \`/like\` while playing music to save your favorites!`));
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        const { cleanTitle } = require('../utils/playerUI');
        const displayItems = likedSongs.map((track, i) => {
            const clean = cleanTitle(track.info.title, track.info.author);
            const author = track.info.author ? track.info.author.replace(/\s*-\s*Topic\s*$/i, '').trim() : 'Unknown';
            return `> **${i + 1}.** ${clean}\n> -# 🎤 ${author}`;
        }).join('\n\n');

        let chunk = displayItems;
        if (chunk.length > 3900) {
            chunk = chunk.substring(0, 3900) + '\n> **... and more!**';
        }

        const msg = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <a:heart_blue:1562334077905014844> Your Liked Songs (${likedSongs.length}/100)`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(chunk)
            );

        return interaction.reply({ components: [msg], flags: MessageFlags.IsComponentsV2 });
    }
};
