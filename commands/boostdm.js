const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boostdm')
        .setDescription('Configure a DM sent to new boosters')
        .addStringOption(opt => opt.setName('message').setDescription('The message to send via DM').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Access Denied**\nYou need `Manage Server` permission to configure boost DMs.'));
            return interaction.reply({ components: [err] });
        }

        const BoostUI = require('../utils/boostUI');
        
        const currentConfig = db.get('boost_dm', interaction.guildId, { enabled: true });

        // Load current configuration or initialize
        const settings = db.get('boost_ui_state', interaction.user.id, {
            mode: 'CV2',
            target: 'dm',
            channelId: null,
            enabled: currentConfig.enabled !== false,
            config: {
                Embed: {},
                CV2: {}
            }
        });
        
        settings.target = 'dm';
        settings.enabled = currentConfig.enabled !== false;
        db.set('boost_ui_state', interaction.user.id, settings);

        const dashboard = BoostUI.buildEmbedDashboard(settings);

        return interaction.reply({ 
            components: [dashboard], 
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
        });
    },
};
