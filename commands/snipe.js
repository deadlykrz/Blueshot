const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const sniper = require('../utils/sniper');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('snipe')
        .setDescription('View the last deleted message in this channel'),

    async execute(interaction) {
        const snipe = sniper.getSnipe(interaction.guildId, interaction.channelId);

        if (!snipe) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> No deleted messages found in this channel.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const section = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <a:omm_ka_kutta:1562333964910206986> Message Sniped`),
                new TextDisplayBuilder().setContent(
                    `**Author:** <@${snipe.author.id}> (${snipe.author.tag})\n` +
                    `**Time:** <t:${Math.floor(snipe.timestamp / 1000)}:R>\n\n` +
                    `**Content:**\n${snipe.content || '*[No Text Content]*'}`
                )
            )
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(snipe.author.displayAvatarURL({ size: 1024, extension: 'png' })));

        const con = new ContainerBuilder()
            .addSectionComponents(section);

        if (snipe.image) {
            con.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(snipe.image)));
        }

        con.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Captured by The Blueshot Audit System`));

        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};

