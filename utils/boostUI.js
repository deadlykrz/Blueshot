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
    MediaGalleryItemBuilder,
    EmbedBuilder
} = require('discord.js');

/**
 * Builds the Embed Creator Dashboard
 */
function buildEmbedDashboard(settings) {
    const mode = settings.mode || 'Embed';
    const data = (settings.config && settings.config[mode]) ? settings.config[mode] : {};
    const channelId = settings.channelId;

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <a:Booster3:1562334094891679835> Boost Announcement Creator`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `### Current Configuration [${mode}]\n` +
                (settings.target === 'channel' ? `* **Target Channel:** ${channelId ? `<#${channelId}>` : '`Not Set`'}\n` : '') +
                `* **Content:** ${data.content ? `\`${data.content.toString().substring(0, 50)}${data.content.toString().length > 50 ? '...' : ''}\`` : '`None`'}\n` +
                `* **Title:** ${data.title ? `\`${data.title.toString().substring(0, 50)}${data.title.toString().length > 50 ? '...' : ''}\`` : '`None`'}\n` +
                `* **Description:** ${data.description ? `\`${data.description.toString().substring(0, 50)}${data.description.toString().length > 50 ? '...' : ''}\`` : '`None`'}\n` +
                `* **Footer:** ${data.footer ? `\`${data.footer.toString().substring(0, 50)}${data.footer.toString().length > 50 ? '...' : ''}\`` : '`None`'}\n` +
                `* **Author:** ${data.author ? `\`${data.author.toString().substring(0, 50)}${data.author.toString().length > 50 ? '...' : ''}\`` : '`None`'}\n` +
                `* **Color:** \`${data.color || 'Default'}\`\n` +
                `* **Image:** ${data.image ? '`Set`' : '`None`'} | **Thumbnail:** ${data.thumbnail ? '`Set`' : '`None`'}`
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`boostui_mode_Embed`).setLabel('Embed Mode').setStyle(mode === 'Embed' ? ButtonStyle.Primary : ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`boostui_mode_CV2`).setLabel('CV2 Mode').setStyle(mode === 'CV2' ? ButtonStyle.Primary : ButtonStyle.Secondary),
                ...(settings.target === 'channel' ? [new ButtonBuilder().setCustomId(`boostui_set_channel`).setLabel('Set Channel').setStyle(ButtonStyle.Secondary)] : []),
                new ButtonBuilder().setCustomId(`boostui_toggle`).setLabel(settings.enabled ? 'Disable System' : 'Enable System').setStyle(settings.enabled ? ButtonStyle.Danger : ButtonStyle.Success)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`boostui_edit_content`).setLabel('Message').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`boostui_edit_title`).setLabel('Title').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`boostui_edit_description`).setLabel('Description').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`boostui_edit_color`).setLabel('Color').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`boostui_edit_thumbnail`).setLabel('Thumbnail').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`boostui_edit_image`).setLabel('Image').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`boostui_edit_footer`).setLabel('Footer').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`boostui_edit_author`).setLabel('Author').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`boostui_test`).setLabel('Test Preview').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`boostui_save`).setLabel('Save Configuration').setStyle(ButtonStyle.Primary)
            )
        );

    return builder;
}

/**
 * Replaces placeholders with actual values
 */
function replaceVariables(str, member, guild) {
    if (!str) return str;
    return str
        .replace(/{user}/g, `<@${member.id}>`)
        .replace(/{user\.tag}/g, member.user.tag)
        .replace(/{user\.name}/g, member.user.username)
        .replace(/{user\.id}/g, member.id)
        .replace(/{server}/g, guild.name)
        .replace(/{server\.name}/g, guild.name)
        .replace(/{server_icon}/g, guild.iconURL ? guild.iconURL({ size: 1024, extension: 'png' }) || '' : '')
        .replace(/{member_count}/g, guild.memberCount.toString())
        .replace(/{bot_avatar}/g, guild.members.me.displayAvatarURL({ size: 1024, extension: 'png' }));
}

/**
 * Builds the actual message based on the current configuration
 */
function buildEmbedMessage(settings, interaction) {
    const mode = settings.mode || 'Embed';
    const data = (settings.config && settings.config[mode]) ? settings.config[mode] : {};
    const member = interaction.member;
    const guild = interaction.guild;

    const content = replaceVariables(data.content, member, guild);
    const title = replaceVariables(data.title, member, guild);
    const description = replaceVariables(data.description, member, guild);
    const footer = replaceVariables(data.footer, member, guild);
    const author = replaceVariables(data.author, member, guild);

    if (mode === 'Embed') {
        const embed = new EmbedBuilder()
            .setTitle(title || null)
            .setDescription(description || null);

        if (footer) embed.setFooter({ text: footer });
        if (author) embed.setAuthor({ name: author });
        if (data.thumbnail && data.thumbnail.toLowerCase() !== 'none') embed.setThumbnail(data.thumbnail);
        if (data.image && data.image.toLowerCase() !== 'none') embed.setImage(data.image);

        if (data.color) {
            if (data.color.toLowerCase() === 'none') embed.setColor(null);
            else {
                try {
                    embed.setColor(data.color.startsWith('#') ? data.color : `#${data.color}`);
                } catch (e) {
                    embed.setColor('#00ffff');
                }
            }
        } else {
            embed.setColor('#00ffff');
        }

        return { content: content || null, embeds: [embed] };
    }

    if (mode === 'CV2') {
        const { MessageFlags } = require('discord.js');
        const imageSize = data.imageSize || 'Big';
        const mainContainer = new ContainerBuilder();

        // 1. External Content (if present, add at top with separator)
        if (content) {
            mainContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(content));
            mainContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
        }

        // 2. Title
        if (title) {
            const displayTitle = title.startsWith('#') ? title : `## ${title}`;
            mainContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(displayTitle));
            mainContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
        }

        // 3. Main Body (Thumbnail + Description)
        if (data.thumbnail && data.thumbnail.toLowerCase() !== 'none') {
            const section = new SectionBuilder();
            section.setThumbnailAccessory(new ThumbnailBuilder().setURL(data.thumbnail));
            section.addTextDisplayComponents(new TextDisplayBuilder().setContent(description || ' '));
            mainContainer.addSectionComponents(section);
        } else if (description) {
            mainContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(description));
        }

        // 4. Image Handling
        if (data.image && data.image.toLowerCase() !== 'none') {
            mainContainer.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(data.image)));
        }

        // 5. Footer
        if (footer) {
            mainContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
            mainContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# ${footer}`));
        }

        // 6. Accent Color
        if (data.color) {
            if (data.color.toLowerCase() === 'none') mainContainer.clearAccentColor();
            else {
                const hex = data.color.replace('#', '');
                const dec = parseInt(hex, 16);
                if (!isNaN(dec)) mainContainer.setAccentColor(dec);
            }
        }

        // Prevent empty container error (Must be between 1 and 40 in length)
        const json = mainContainer.toJSON();
        if (!json.components || json.components.length === 0) {
            mainContainer.addTextDisplayComponents(new TextDisplayBuilder().setContent('*Empty CV2 Configuration*'));
        }

        return { 
            components: [mainContainer], 
            flags: MessageFlags.IsComponentsV2 
        };
    }

    return { content: 'Empty Embed Configuration' };
}

module.exports = {
    buildEmbedDashboard,
    buildEmbedMessage
};
