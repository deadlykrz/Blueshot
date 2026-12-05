const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

module.exports = {
    category: 'Utility',
    data: new SlashCommandBuilder()
        .setName('support')
        .setDescription('Get the link for the support server'),

    async execute(interaction) {
        const supportLink = 'https://discord.gg/3HYkqmuVth';

        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <:Support:1562334015556685825> Support Server`),
                new TextDisplayBuilder().setContent(`Need help or have suggestions? Join our community!`)
            )
            .addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('Join Support')
                        .setURL(supportLink)
                        .setStyle(ButtonStyle.Link)
                )
            );

        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
