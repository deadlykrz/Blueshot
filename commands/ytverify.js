const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder
} = require('discord.js');
const db = require('../utils/database');
const YTVerifyUI = require('../utils/ytVerifyUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ytverify')
        .setDescription('Setup YouTube subscription verification')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        const settings = db.get('yt-verify', interaction.guildId, {
            enabled: false,
            ytChannelName: null,
            ytChannelUrl: null,
            roleId: null,
            channelId: null,
            reviewChannelId: null,
            logChannelId: null
        });

        // Check if this was called via the 'verify' alias by a non-admin
        const isPublicCall = interaction.isMock && (interaction._rawName === 'verify' || interaction._rawName === 'v');
        const isAdmin = interaction.member.permissions.has(PermissionFlagsBits.ManageGuild);

        if (isPublicCall && !isAdmin) {
            if (!settings.enabled) {
                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Verification Offline:** YouTube verification is not currently enabled on this server.`));
                return await interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
            }

            const prompt = YTVerifyUI.buildVerifyPrompt(settings);
            return await interaction.reply({ components: [prompt], flags: MessageFlags.IsComponentsV2 });
        }

        // Default: Show Dashboard (Admins)
        const dashboard = YTVerifyUI.buildDashboard(interaction.guild, settings);

        await interaction.reply({
            components: [dashboard],
            flags: MessageFlags.IsComponentsV2
        });
    },
};
