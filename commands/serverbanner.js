const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder
} = require('discord.js');
const { buildFooterButtons } = require('../utils/helpUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('serverbanner')
        .setDescription('View the current server\'s banner'),

    async execute(interaction) {
        const guild = interaction.guild;
        const bannerURL = guild.bannerURL({ size: 1024 });

        if (!bannerURL) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> This server does not have a banner.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:info:1562333958090399816> Server Banner: ${guild.name}`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addMediaGalleryComponents(
                new MediaGalleryBuilder().addItems(
                    new MediaGalleryItemBuilder().setURL(bannerURL)
                )
            );

        await interaction.reply({ 
            components: [con, buildFooterButtons(interaction.client)], 
            flags: MessageFlags.IsComponentsV2 
        });
    },
};
