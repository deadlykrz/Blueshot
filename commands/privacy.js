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
        .setName('privacy')
        .setDescription('View the bot\'s privacy policy'),

    async execute(interaction) {
        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## 🛡️ Privacy Policy`),
                new TextDisplayBuilder().setContent(`Your privacy is important to us. The Blueshot only collects the data necessary for its functionality, such as Guild IDs, User IDs for AFK/Premium status, and configuration settings.\n\nWe do not store message content long-term.`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

        await interaction.reply({ 
            components: [con, buildFooterButtons(interaction.client)], 
            flags: MessageFlags.IsComponentsV2 
        });
    },
};
