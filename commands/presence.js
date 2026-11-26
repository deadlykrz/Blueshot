const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    ThumbnailBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    SectionBuilder
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('presence')
        .setDescription("Displays a user's current status and activities")
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The user to check')
                .setRequired(false)
        ),

    async execute(interaction) {
        const member = interaction.options.getMember('target') || interaction.member;
        const { user, presence } = member;

        const statusIcons = {
            online: '🟢',
            idle: '🟡',
            dnd: '🔴',
            offline: '⚪'
        };

        const statusText = {
            online: 'Online',
            idle: 'Idle',
            dnd: 'Do Not Disturb',
            offline: 'Offline'
        };

        const status = presence ? `${statusIcons[presence.status]} ${statusText[presence.status]}` : '⚪ Offline';

        const clientStatus = presence?.clientStatus || {};
        const devices = Object.keys(clientStatus).map(d => d.charAt(0).toUpperCase() + d.slice(1)).join(', ') || 'None';

        const customActivity = presence?.activities.find(a => a.type === 4);
        const customStatus = customActivity ? `${customActivity.emoji || ''} ${customActivity.state || ''}`.trim() : 'None';

        const otherActivities = presence?.activities.filter(a => a.type !== 4).map(a => {
            const icons = { 0: '🎮', 1: '🟣', 2: '🎧', 3: '📺', 5: '🏆' };
            return `> ${icons[a.type] || '✨'} \`${a.name}\`${a.details ? ` - ${a.details}` : ''}`;
        }).join('\n') || '> No current activity';

        const presenceContent = `### <a:doty:1562333961135325288> __User Status__\n` +
            `> **Target:** \`${user.displayName || user.username}\`\n` +
            `> **Status:** \`${status}\`\n` +
            `> **Device:** \`${devices}\`\n` +
            `> **Custom:** \`${customStatus}\`\n\n` +
            `### <a:doty:1562333961135325288> __Activities__\n` +
            `${otherActivities}`;

        const section = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(presenceContent)
            );

        if (user.displayAvatarURL()) {
            section.setThumbnailAccessory(new ThumbnailBuilder().setURL(user.displayAvatarURL({ size: 1024, extension: 'png' })));
        }

        const container = new ContainerBuilder()
            .addSectionComponents(section)
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Requested by ${interaction.user.username}`)
            );

        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
        });
    },
};
