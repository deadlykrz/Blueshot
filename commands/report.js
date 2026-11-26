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
        .setName('report')
        .setDescription('Report a user or a bug')
        .addStringOption(opt =>
            opt.setName('type')
                .setDescription('Type of report')
                .setRequired(true)
                .addChoices(
                    { name: 'Server Report (Staff)', value: 'server' },
                    { name: 'Bot Report (Developers)', value: 'bot' }
                ))
        .addStringOption(opt => opt.setName('details').setDescription('Details of the report').setRequired(true)),

    async execute(interaction) {
        const type = interaction.options.getString('type');
        const details = interaction.options.getString('details');
        const { logToDevChannel } = require('../utils/logger');
        const db = require('../utils/database');

        if (type === 'bot') {
            // 1. Notify the developers (Global Bot Report)
            const globalSettings = db.get('logging', 'global', { reports: null });
            await logToDevChannel(interaction.client, 'report', {
                commandName: 'report',
                userTag: interaction.user.tag,
                userId: interaction.user.id,
                guildName: interaction.guild.name,
                guildId: interaction.guild.id,
                channelId: interaction.channelId,
                details: details,
                isBotReport: true
            });

            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:Report:1562334152681066496> Bot Report Sent`),
                new TextDisplayBuilder().setContent(`Your report regarding the bot has been sent directly to our developers. Thank you!`)
            );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // --- SERVER REPORT ---
        const logging = db.get('logging', interaction.guildId, { reports: null });
        if (logging.reports) {
            const reportChannel = interaction.guild.channels.cache.get(logging.reports);
            if (reportChannel) {
                const reportEmbed = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## <:Report:1562334152681066496> New Server Report`),
                        new TextDisplayBuilder().setContent(
                            `**Reporter:** ${interaction.user.tag} (\`${interaction.user.id}\`)\n` +
                            `**Channel:** <#${interaction.channelId}>\n` +
                            `**Time:** <t:${Math.floor(Date.now() / 1000)}:f>\n\n` +
                            `**Details:**\n${details}`
                        )
                    )
                    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

                await reportChannel.send({ components: [reportEmbed], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
            }
        }

        const success = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <:Report:1562334152681066496> Server Report Received`),
            new TextDisplayBuilder().setContent(`Your report has been sent to the server staff.\n\n**Details:** ${details}`)
        );
        return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
    },
};
