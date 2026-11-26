const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('setboost')
        .setDescription('Configure server boost announcement')
        .addChannelOption(opt => opt.setName('channel').setDescription('The channel for boost messages').setRequired(true))
        .addStringOption(opt => opt.setName('message').setDescription('The boost message (use {user} for booster)').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Access Denied**\nYou need `Manage Server` permission to configure boost announcements.'));
            return interaction.reply({ components: [err] });
        }

        const db = require('../utils/database');
        const BoostUI = require('../utils/boostUI');
        
        const currentConfig = db.get('boost_config', interaction.guildId, { enabled: true });
        
        // Load current configuration or initialize
        const settings = db.get('boost_ui_state', interaction.user.id, {
            mode: 'CV2',
            target: 'channel',
            channelId: null,
            enabled: currentConfig.enabled !== false,
            config: {
                Embed: {},
                CV2: {}
            }
        });
        
        settings.target = 'channel';
        settings.enabled = currentConfig.enabled !== false;
        db.set('boost_ui_state', interaction.user.id, settings);

        const dashboard = BoostUI.buildEmbedDashboard(settings);

        return interaction.reply({ 
            components: [dashboard], 
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
        });
    },
};
