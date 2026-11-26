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
    aliases: ['inv'],
    data: new SlashCommandBuilder()
        .setName('invite')
        .setDescription('Get the bot\'s invite link'),

    async execute(interaction) {
        const botName = interaction.client.user.username;
        const invite = `https://discord.com/api/oauth2/authorize?client_id=${interaction.client.user.id}&permissions=8&scope=bot%20applications.commands`;

        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <a:A_cyanthunder:1562333997995003954> Invite ${botName}`),
                new TextDisplayBuilder().setContent(`> Add me to your server Best Antinuke and Best Quality Music!`)
            )
            .addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('Invite Now')
                        .setURL(invite)
                        .setStyle(ButtonStyle.Link)
                )
            );

        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
