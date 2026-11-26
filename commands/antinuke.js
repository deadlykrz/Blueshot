const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
const AntiNuke = require('../utils/antinuke');
const UI = require('../utils/antinukeUI');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('antinuke')
        .setDescription('Manage the server security system')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(sub => sub.setName('panel').setDescription('Open the Security Dashboard'))
        .addSubcommand(sub => sub.setName('enable').setDescription('Enable global antinuke protection'))
        .addSubcommand(sub => sub.setName('disable').setDescription('Disable global antinuke protection'))
        .addSubcommand(sub => sub.setName('status').setDescription('View the live antinuke status'))
        .addSubcommand(sub => sub.setName('config').setDescription('Configure modules, punishment, logs and access'))
        .addSubcommand(sub => sub.setName('help').setDescription('Show antinuke commands')),

    async execute(interaction) {
        if (!interaction.guild) {
            const error = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('## <:sym_crossCyan:1563044794920345720> Server only\nAntinuke can only be used inside a server.'));
            return interaction.reply({ components: [error], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
        let sub = interaction.options?.getSubcommand?.(false);
        if (interaction.isMock && !sub) {
            const args = (interaction.originalMessage?.content || '').trim().split(/ +/).slice(1);
            sub = ['enable', 'disable', 'status', 'config', 'help'].includes((args[0] || '').toLowerCase()) ? args[0].toLowerCase() : 'panel';
        }
        sub ||= 'panel';
        if (!AntiNuke.isSecurityUser(interaction.guild, interaction.user.id)) {
            const error = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## <:sym_crossCyan:1563044794920345720> ACCESS DENIED'),
                new TextDisplayBuilder().setContent('Only the **Server Owner**, **Bot Developers**, or registered **Extra Owners** can change antinuke settings.')
            );
            return interaction.reply({ components: [error], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const settings = AntiNuke.getSettings(interaction.guild.id);
        if (sub === 'enable' || sub === 'disable') {
            settings.enabled = sub === 'enable';
            AntiNuke.saveSettings(interaction.guild.id, settings);
            if (settings.enabled) require('../utils/backup').createSnapshot(interaction.guild).catch(() => {});
            const container = UI.buildDashboardContainer(interaction.guild, settings);
            return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
        }
        if (sub === 'status') {
            return interaction.reply({ components: [UI.buildStatusContainer(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 });
        }
        if (sub === 'help') {
            const prefix = db.get('prefixes', interaction.guild.id, { prefix: process.env.PREFIX || '?' }).prefix || process.env.PREFIX || '?';
            const help = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## <:antinuke:1562730550765158432> ANTINUKE COMMANDS'),
                new TextDisplayBuilder().setContent(`**Slash commands**\n\`/antinuke panel\` — Open the security dashboard\n\`/antinuke enable\` — Turn on global protection\n\`/antinuke disable\` — Turn off global protection\n\`/antinuke status\` — View current settings\n\`/antinuke config\` — Open configuration\n\n**Prefix shortcuts**\n\`${prefix}antinuke\` — Open dashboard\n\`${prefix}antinuke enable\`\n\`${prefix}antinuke disable\`\n\`${prefix}antinuke status\`\n\`${prefix}antinuke config\`\n\`${prefix}antinuke help\``)
            ).addActionRowComponents(new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('antinuke_panel_back').setLabel('Open Dashboard').setStyle(ButtonStyle.Primary)));
            return interaction.reply({ components: [help], flags: MessageFlags.IsComponentsV2 });
        }
        return interaction.reply({ components: [UI.buildDashboardContainer(interaction.guild, settings)], flags: MessageFlags.IsComponentsV2 });
    }
};
