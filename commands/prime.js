const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    MessageFlags,
    SeparatorBuilder,
    SectionBuilder,
    ThumbnailBuilder
} = require('discord.js');

module.exports = {
    category: 'Premium',
    data: new SlashCommandBuilder()
        .setName('prime')
        .setDescription('The Blueshot | Features & Advantages'),

    async execute(interaction) {
        const me = interaction.guild.members.me;
        const botAvatar = me.avatarURL({ size: 1024, extension: 'png' }) ||
            interaction.client.user.displayAvatarURL({ size: 1024, extension: 'png' });

        const mainSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:feather:1562333972971913307> The Blueshot | FEATURES`),
                new TextDisplayBuilder().setContent(
                    `Explore the professional advantages unlocked by The Blueshot:\n\n` +
                    `**<a:blackdot:1562333984179097611> Prime Advantages:**\n\n` +
                    `› **No-Prefix Access**\n` +
                    `└ Run all commands directly without prefixes.\n\n` +
                    `› **24/7 Voice Persistence**\n` +
                    `└ Stays in VC indefinitely, even when empty.\n\n` +
                    `› **Pro Audio Engine**\n` +
                    `└ High-fidelity filters (8D, Nightcore, etc).\n\n` +
                    `› **Identity Control**\n` +
                    `└ Custom bot name and avatar for this server.\n\n` +
                    `› **Advanced Dashboards**\n` +
                    `└ Full access to interactive V2 layout editors.\n\n` +
                    `› **Smart Autoplay**\n` +
                    `└ Neural-powered intelligent song discovery.`
                )
            )
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar));

        const primeContainer = new ContainerBuilder()
            .addSectionComponents(mainSection)
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(2))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-*Join support server for pricing & inquiries.*`)
            )
            .addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('Get Prime')
                        .setURL('https://discord.gg/3HYkqmuVth')
                        .setStyle(ButtonStyle.Link),
                    new ButtonBuilder()
                        .setCustomId('premium_status_check')
                        .setLabel('Check Status')
                        .setStyle(ButtonStyle.Secondary)
                )
            );

        return interaction.reply({ components: [primeContainer], flags: MessageFlags.IsComponentsV2 });
    },
};
