const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('chatunban')
        .setDescription('Restore a user\'s ability to chat in a channel')
        .addUserOption(opt => opt.setName('target').setDescription('The user to unrestrict').setRequired(true))
        .addChannelOption(opt => opt.setName('channel').setDescription('The channel (defaults to current)').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const channel = interaction.options.getChannel('channel') || interaction.channel;

        try {
            await channel.permissionOverwrites.delete(target, `Chatunban by ${interaction.user.tag}`);

            const { SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
            const con = new ContainerBuilder();
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <a:Cyan_Alert:1562334031272607794> Permissions Restored`),
                    new TextDisplayBuilder().setContent(
                        `> The following user has been unrestricted from chatting.\n\n` +
                        `* **User:** <@${target.id}>\n` +
                        `* **Channel:** ${channel}\n` +
                        `* **Status:** \`RESTORED\``
                    )
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.displayAvatarURL({ size: 256 })));

            con.addSectionComponents(section)
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Action performed by ${interaction.user.tag}`));

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        } catch (e) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Failed to restore permissions: ${e.message}`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    },
};
