const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ContainerBuilder, TextDisplayBuilder, EmbedBuilder } = require('discord.js');
const AntiMod = require('../utils/automod');
const { buildAutomodDashboard, buildPunishmentContainer } = require('../utils/automodUI');

module.exports = {
    allowNoSubcommand: true,
    data: new SlashCommandBuilder()
        .setName('automod')
        .setDescription('Manage the Bot Automod settings (Unified Dashboard)')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addSubcommand(sub => sub.setName('help').setDescription('Show all automod prefix commands')),
    async execute(interaction) {
        let sub = null;
        try { sub = interaction.options.getSubcommand(); } catch (e) { }

        if (sub === 'help') {
            const db = require('../utils/database');
            const prefixData = db.get('prefixes', interaction.guild?.id || 'global', { prefix: process.env.PREFIX || '?' });
            const prefix = prefixData.prefix || process.env.PREFIX || '?';

            const embed = new EmbedBuilder()
                .setTitle('<:automod:1562333945406816266> Automod Commands (Prefix)')
                .setColor('#2b2d31')
                .setDescription(`These commands are available via prefix (e.g. \`${prefix}automod\`, \`${prefix}autorole\`):\n\n` +
                    `\`${prefix}automod\` - Configure auto-moderation settings\n` +
                    `\`${prefix}automodwhitelist\` - Manage automod exemptions\n` +
                    `\`${prefix}autonick\` - Set up auto-nicknaming for new members\n` +
                    `\`${prefix}autoreact\` - Set up auto-reactions for specific channels/messages\n` +
                    `\`${prefix}autoresponder\` - Configure automated text responses\n` +
                    `\`${prefix}autorole\` - Set up automatic role assignment`
                );

            return interaction.reply({ embeds: [embed] });
        }

        const AntiNuke = require('../utils/antinuke');
        if (!AntiNuke.isSecurityUser(interaction.guild, interaction.user.id)) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('### <:sym_crossCyan:1562333934954610749> **Access Denied**'),
                new TextDisplayBuilder().setContent('Only the **Server Owner**, **Bot Developer**, or **Antinuke Extra Owners** can manage Automod configuration.')
            );
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        const settings = AntiMod.getSettings(interaction.guildId);
        const container = buildAutomodDashboard(interaction.guild, settings);

        return interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    }
};
