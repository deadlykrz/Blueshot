const {
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ThumbnailBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder
} = require('discord.js');

/**
 * Builds the YouTube Verification Dashboard for configuration
 */
function buildDashboard(guild, settings) {
    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## 📺 YouTube Verification Setup`),
            new TextDisplayBuilder().setContent(
                `Configure the YouTube subscription verification system.\n\n` +
                `**Status:** ${settings.enabled ? '<:TickYes:1562333941804040233> Enabled' : '<:sym_crossCyan:1562333934954610749> Disabled'}\n` +
                `**YT Channel:** \`${settings.ytChannelName || 'Not Set'}\`\n` +
                `**YT Link:** ${settings.ytChannelUrl ? `[Click Here](${settings.ytChannelUrl})` : '`Not Set`'}\n` +
                `**Verification Role:** ${settings.roleId ? `<@&${settings.roleId}>` : '`Not Set`'}\n` +
                `**Submission Channel:** ${settings.channelId ? `<#${settings.channelId}>` : '`Not Set`'}\n` +
                `**Review Channel:** ${settings.reviewChannelId ? `<#${settings.reviewChannelId}>` : '`Not Set`'}\n` +
                `**Logs Channel:** ${settings.logChannelId ? `<#${settings.logChannelId}>` : '`Not Set`'}`
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ytverify_toggle').setLabel(settings.enabled ? 'Disable' : 'Enable').setStyle(settings.enabled ? ButtonStyle.Danger : ButtonStyle.Success),
                new ButtonBuilder().setCustomId('ytverify_edit_name').setLabel('YT Name').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('ytverify_edit_link').setLabel('YT Link').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ytverify_edit_role').setLabel('Set Role').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('ytverify_edit_channel').setLabel('Submission Ch').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('ytverify_edit_review').setLabel('Review Ch').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ytverify_edit_logs').setLabel('Logs Ch').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('ytverify_send_prompt').setLabel('Send Prompt').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId('ytverify_reset').setLabel('Reset').setStyle(ButtonStyle.Danger)
            )
        );

    return builder;
}

/**
 * Builds the verification prompt for users
 */
function buildVerifyPrompt(settings) {
    const roleMention = settings.roleId ? `<@&${settings.roleId}>` : '**Verified**';
    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## 📺 YouTube Verification`),
            new TextDisplayBuilder().setContent(
                `To get verified and receive the ${roleMention} role, you must subscribe to our YouTube channel.\n\n` +
                `**Step 1:** Subscribe to [**${settings.ytChannelName || 'Our Channel'}**](${settings.ytChannelUrl || '#'}).\n` +
                `**Step 2:** Take a screenshot of your subscription.\n` +
                `**Step 3:** Click the button below and upload your screenshot.`
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('ytverify_start_submission').setLabel('Submit Screenshot').setStyle(ButtonStyle.Success).setEmoji('📸')
            )
        );

    return builder;
}

/**
 * Builds the review panel for staff
 */
function buildReviewPanel(user, ssUrl, guildName) {
    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## 🔍 Verification Review`),
            new TextDisplayBuilder().setContent(
                `**User:** <@${user.id}> (${user.tag})\n` +
                `**User ID:** \`${user.id}\`\n` +
                `**Server:** \`${guildName}\`\n\n` +
                `Please review the screenshot below and approve/deny the verification.`
            )
        )
        .addMediaGalleryComponents(
            new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(ssUrl))
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`ytverify_approve_${user.id}`).setLabel('Approve').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`ytverify_deny_${user.id}`).setLabel('Deny').setStyle(ButtonStyle.Danger)
            )
        );

    return builder;
}

/**
 * Builds the verification instructions
 */
function buildVerifyInstructions() {
    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## 📝 Submission Steps`),
            new TextDisplayBuilder().setContent(
                `1. **Ensure** your YouTube account name is visible in the screenshot.\n` +
                `2. **Check** that the "Subscribed" button is clearly shown.\n` +
                `3. **Upload** the screenshot as a message in this channel now.`
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    return builder;
}

module.exports = {
    buildDashboard,
    buildVerifyPrompt,
    buildReviewPanel,
    buildVerifyInstructions
};
