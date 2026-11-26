const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    premium: true,
    category: 'Premium',
    data: new SlashCommandBuilder()
        .setName('createembed')
        .setDescription('Open the interactive dashboard to create and post custom embeds')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),


    async execute(interaction) {
        const db = require('../utils/database');
        const EmbedUI = require('../utils/embedUI');
        
        // Load current configuration or initialize
        const settings = db.get('embed_creator', interaction.user.id, {
            mode: 'Embed',
            channelId: null,
            config: {
                Embed: {},
                CV2: {}
            }
        });

        const dashboard = EmbedUI.buildEmbedDashboard(settings);

        return interaction.reply({ 
            components: [dashboard], 
            flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral 
        });
    },
};
