const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mediachannel')
        .setDescription('Set or unset the current channel as a media-only channel')
        .addBooleanOption(opt => opt.setName('enabled').setDescription('Enable or disable media-only mode').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        const enabled = interaction.options.getBoolean('enabled');
        const channelId = interaction.channelId;
        const guildId = interaction.guildId;

        const mediaChannels = db.get('media_channels', guildId, []);
        
        if (enabled) {
            if (!mediaChannels.includes(channelId)) mediaChannels.push(channelId);
        } else {
            const index = mediaChannels.indexOf(channelId);
            if (index > -1) mediaChannels.splice(index, 1);
        }

        db.set('media_channels', guildId, mediaChannels);

        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:utility:1562334087887331333> Media Channel Configuration`),
                new TextDisplayBuilder().setContent(`Media-only mode has been **${enabled ? 'enabled' : 'disabled'}** for this channel.`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

        await interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
