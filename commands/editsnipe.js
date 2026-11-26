const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const sniper = require('../utils/sniper');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('editsnipe')
        .setDescription('View the last edited message in this channel'),

    async execute(interaction) {
        const edit = sniper.getEdit(interaction.guildId, interaction.channelId);

        if (!edit) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> No edited messages found in this channel.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const section = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <a:omm_ka_kutta:1562333964910206986> Edited Message Snipe`),
                new TextDisplayBuilder().setContent(
                    `**Author:** <@${edit.author.id}> (${edit.author.tag})\n` +
                    `**Time:** <t:${Math.floor(edit.timestamp / 1000)}:R>\n\n` +
                    `**Original Content:**\n${edit.content || '*[No Text Content]*'}`
                )
            )
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(edit.author.displayAvatarURL({ size: 1024, extension: 'png' })));

        const con = new ContainerBuilder()
            .addSectionComponents(section)
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Captured by The Blueshot Audit System`));

        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};

