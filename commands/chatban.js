const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('chatban')
        .setDescription('Prevent a user from chatting in a channel')
        .addUserOption(opt => opt.setName('target').setDescription('The user to restrict').setRequired(true))
        .addChannelOption(opt => opt.setName('channel').setDescription('The channel (defaults to current)').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        const target = interaction.options.getUser('target');
        const channel = interaction.options.getChannel('channel') || interaction.channel;

        try {
            await channel.permissionOverwrites.edit(target, {
                SendMessages: false
            }, { reason: `Chatban by ${interaction.user.tag}` });

            const { SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
            const con = new ContainerBuilder();
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <a:Cyan_Alert:1562334031272607794> Chat Restricted`),
                    new TextDisplayBuilder().setContent(
                        `> The following user has been restricted from chatting.\n\n` +
                        `* **User:** <@${target.id}>\n` +
                        `* **Channel:** ${channel}\n` +
                        `* **Status:** \`RESTRICTED\``
                    )
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.displayAvatarURL({ size: 256 })));

            con.addSectionComponents(section)
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Action performed by ${interaction.user.tag}`));

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        } catch (e) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Failed to restrict user: ${e.message}`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    },
};
