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
            new TextDisplayBuilder().setContent(`## 🎨 Embed Creator Dashboard`),
            new TextDisplayBuilder().setContent(
                `### Current Configuration [${mode}]\n` +
                `* **Target Channel:** ${channelId ? `<#${channelId}>` : '`Not Set (Will post in current)`'}\n` +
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
                new ButtonBuilder().setCustomId(`embed_mode_Embed`).setLabel('Embed Mode').setStyle(mode === 'Embed' ? ButtonStyle.Primary : ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`embed_mode_CV2`).setLabel('CV2 Mode').setStyle(mode === 'CV2' ? ButtonStyle.Primary : ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`embed_set_channel`).setLabel('Set Channel').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`embed_edit_content`).setLabel('Message').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`embed_edit_title`).setLabel('Title').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`embed_edit_description`).setLabel('Description').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`embed_edit_color`).setLabel('Color').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`embed_edit_thumbnail`).setLabel('Thumbnail').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`embed_edit_image`).setLabel('Image').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`embed_edit_footer`).setLabel('Footer').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`embed_edit_author`).setLabel('Author').setStyle(ButtonStyle.Secondary)
            ),
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId(`embed_test`).setLabel('Test Preview').setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId(`embed_post`).setLabel('Post Embed').setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId(`embed_reset`).setLabel('Reset').setStyle(ButtonStyle.Danger)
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
