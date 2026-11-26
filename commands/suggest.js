const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('suggest')
        .setDescription('Submit or configure suggestions for the server')
        .addSubcommand(sub =>
            sub.setName('submit')
                .setDescription('Submit a new suggestion')
                .addStringOption(opt => opt.setName('suggestion').setDescription('Your suggestion').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('setchannel')
                .setDescription('Set the channel where suggestions are posted (Admin Only)')
                .addChannelOption(opt => opt.setName('channel').setDescription('The suggestion channel').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('clear')
                .setDescription('Disable the suggestion system for this server (Admin Only)')
        ),

    async execute(interaction) {
        const subcommand = interaction.options.getSubcommand();
        const guildId = interaction.guildId;

        if (subcommand === 'submit') {
            const suggestion = interaction.options.getString('suggestion');
            const config = db.get('suggestions', guildId, { channelId: null });

            if (!config.channelId) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:sym_crossCyan:1562333934954610749> Suggestion Error`),
                    new TextDisplayBuilder().setContent(`Suggestion channel is not configured. Ask an admin to set it up using \`/suggest setchannel\`.`)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            const channel = interaction.guild.channels.cache.get(config.channelId);
            if (!channel) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:sym_crossCyan:1562333934954610749> Suggestion Error`),
                    new TextDisplayBuilder().setContent(`The configured suggestion channel no longer exists. Please re-run \`/suggest setchannel\`.`)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            const con = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:utility:1562334087887331333> New Suggestion`),
                    new TextDisplayBuilder().setContent(`**User:** <@${interaction.user.id}>\n**Suggestion:**\n> ${suggestion}`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('suggest_upvote').setLabel('0').setStyle(ButtonStyle.Secondary).setEmoji('👍'),
                new ButtonBuilder().setCustomId('suggest_downvote').setLabel('0').setStyle(ButtonStyle.Secondary).setEmoji('👎')
            );

            try {
                await channel.send({ components: [con, row], flags: MessageFlags.IsComponentsV2 });
                const success = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:TickYes:1562333941804040233> Suggestion Sent`),
                    new TextDisplayBuilder().setContent(`Your suggestion has been posted to <#${channel.id}>.`)
                );
                return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            } catch (e) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:sym_crossCyan:1562333934954610749> Error`),
                    new TextDisplayBuilder().setContent(`Failed to send suggestion: ${e.message}`)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }
        }

        if (subcommand === 'setchannel') {
            const isServerOwner = interaction.user.id === interaction.guild.ownerId;
            const isBotDev = interaction.user.id === process.env.OWNER_ID;

            if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild) && !isServerOwner && !isBotDev) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:sym_crossCyan:1562333934954610749> Access Denied`),
                    new TextDisplayBuilder().setContent(`You need **Manage Server** permissions to configure the suggestion system.`)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            const channel = interaction.options.getChannel('channel');
            db.set('suggestions', guildId, { channelId: channel.id });

            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:TickYes:1562333941804040233> Configuration Updated`),
                new TextDisplayBuilder().setContent(`Suggestions will now be posted to <#${channel.id}>.`)
            );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (subcommand === 'clear') {
            const isServerOwner = interaction.user.id === interaction.guild.ownerId;
            const isBotDev = interaction.user.id === process.env.OWNER_ID;

            if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild) && !isServerOwner && !isBotDev) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:sym_crossCyan:1562333934954610749> Access Denied`),
                    new TextDisplayBuilder().setContent(`You need **Manage Server** permissions to disable the suggestion system.`)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            db.delete('suggestions', guildId);

            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:TickYes:1562333941804040233> System Disabled`),
                new TextDisplayBuilder().setContent(`The suggestion system has been disabled for this server.`)
            );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    },
};

