const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const { buildFooterButtons } = require('../utils/helpUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('emojilist')
        .setDescription('Displays all emojis in the server'),

    async execute(interaction) {
        const emojis = interaction.guild.emojis.cache;

        if (emojis.size === 0) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> This server has no custom emojis.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const list = emojis.map(e => e.toString()).join(' ');
        
        // Handle long lists by splitting if necessary, but for now we'll just show as much as possible
        const truncatedList = list.length > 2000 ? list.slice(0, 1990) + '...' : list;

        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:info:1562333958090399816> Server Emojis (${emojis.size})`),
                new TextDisplayBuilder().setContent(truncatedList)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

        await interaction.reply({ 
            components: [con, buildFooterButtons(interaction.client)], 
            flags: MessageFlags.IsComponentsV2 
        });
    },
};
