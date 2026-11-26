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

const db = require('./database');

/**
 * Replaces placeholders in welcome text
 */
function replaceVars(text, member, guild) {
    if (!text || typeof text !== 'string') return text;

    // Calculate ordinal position
    const count = guild.memberCount;
    const suffix = (count % 10 === 1 && count % 100 !== 11) ? 'st' :
        (count % 10 === 2 && count % 100 !== 12) ? 'nd' :
            (count % 10 === 3 && count % 100 !== 13) ? 'rd' : 'th';
    const position = `${count}${suffix}`;

    // Fetch Invite Data
    const InviteTracker = require('./inviteTracker');
    const invData = db.get('inviter_map', `${guild.id}.${member.id}`, null);
    let inviterUser = null;
    let invStats = { total: 0, fake: 0, leave: 0, bonus: 0 };

    if (invData) {
        inviterUser = guild.members.cache.get(invData.inviterId) || { user: { username: 'Unknown', id: invData.inviterId } };
        const s = InviteTracker.getStats(guild.id, invData.inviterId);
        invStats = s;
    }

    const totalInvites = invStats.total + invStats.bonus - invStats.fake - invStats.leave;

    const vars = {
        '{user}': `<@${member.id}>`,
        '{user_name}': member.user.username,
        '{user_id}': member.id,
        '{user_tag}': member.user.tag,
        '{user_nick}': member.displayName || member.user.username,
        '{user_avatar}': member.user.displayAvatarURL({ size: 1024, extension: 'png' }),
        '{user_joindate}': `<t:${Math.floor(member.joinedTimestamp / 1000)}:f>`,
        '{user_createdate}': `<t:${Math.floor(member.user.createdTimestamp / 1000)}:f>`,
        '{mention}': `<@${member.id}>`,

        '{server}': guild.name,
        '{server_name}': guild.name,
        '{server_id}': guild.id,
        '{server_icon}': guild.iconURL({ size: 1024, extension: 'png' }) || 'https://cdn.discordapp.com/embed/avatars/0.png',
        '{server_boosts}': guild.premiumSubscriptionCount || 0,
        '{server_tier}': guild.premiumTier || 0,
        '{server_owner}': `<@${guild.ownerId}>`,

        '{membercount}': guild.memberCount,
        '{server_membercount}': guild.memberCount,
        '{position}': position,
        '{channel}': member.voice?.channel ? `<#${member.voice.channel.id}>` : '',

        '{inviter:name}': inviterUser ? (inviterUser.user?.username || inviterUser.username || 'Unknown') : 'Unknown',
        '{inviter:mention}': inviterUser ? `<@${inviterUser.id || invData.inviterId}>` : 'Unknown',
        '{inviter:id}': inviterUser ? (inviterUser.id || invData.inviterId) : 'Unknown',
        '{invites}': totalInvites,

        '{bot_avatar}': guild.members?.me?.displayAvatarURL({ size: 1024, extension: 'png' }) || '',
    };

    let res = text;
    for (const [key, value] of Object.entries(vars)) {
        const regex = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
        res = res.replace(regex, value);
    }
    return res;
}

/**
 * Builds the main dashboard (Pic 2)
 */
function buildMainDashboard(guild, settings) {
    const slots = settings.slots || {};

    const s1 = slots['1'] || { enabled: false, type: 'None', channelId: null };
    const s2 = slots['2'] || { enabled: false, type: 'None', channelId: null };
    const s3 = slots['3'] || { enabled: false, type: 'None', channelId: null };

    const builder = {
        type: 17, // Container
        accent_color: 0x2b2d31,
        components: [
            {
                type: 10, // Text Display
                content: `## <:utility:1562334087887331333> **WELCOMER PROTOCOL**\nManage your server's automated greeting systems below.`
            },
            { type: 14, style: 1 }, // Divider
            {
                type: 14, // Spacing Separator
                spacing: 2 // Large Spacing
            },
            {
                type: 10, // Text Display
                content: `**SYSTEM STATUS | WELCOME SLOTS**\n` +
                    `${s1.enabled ? '<:TickYes:1562333941804040233>' : '<:sym_crossCyan:1562333934954610749>'} **Welcome 1** • \`${s1.type}\` • ${s1.channelId ? `<#${s1.channelId}>` : '`Not Set`'}\n` +
                    `${s2.enabled ? '<:TickYes:1562333941804040233>' : '<:sym_crossCyan:1562333934954610749>'} **Welcome 2** • \`${s2.type}\` • ${s2.channelId ? `<#${s2.channelId}>` : '`Not Set`'}\n` +
                    `${s3.enabled ? '<:TickYes:1562333941804040233>' : '<:sym_crossCyan:1562333934954610749>'} **Welcome 3** • \`${s3.type}\` • ${s3.channelId ? `<#${s3.channelId}>` : '`Not Set`'}`
            },
            {
                type: 14, // Spacing Separator
                spacing: 2 // Large Spacing
            },
            { type: 14, style: 1 }, // Divider
            {
                type: 10, // Text Display
                content: `**UTILITIES & FEATURES**\n` +
                    `${settings.dm?.enabled ? '<:TickYes:1562333941804040233>' : '<:sym_crossCyan:1562333934954610749>'} **DM Welcome** • ${settings.dm?.enabled ? 'Active' : 'Standby'}\n` +
                    `${settings.leave?.enabled ? '<:TickYes:1562333941804040233>' : '<:sym_crossCyan:1562333934954610749>'} **Goodbye** • ${settings.leave?.enabled ? 'Active' : 'Standby'}\n` +
                    `<:utility:1562334087887331333> **Ping Role** • ${settings.pingRole ? `<@&${settings.pingRole}>` : '`Disabled`'}`
            },
            {
                type: 14, // Spacing Separator
                spacing: 1 // Small Spacing
            },
            {
                type: 1, // Action Row
                components: [
                    new ButtonBuilder().setCustomId('greet_slot_1').setLabel('Slot 1').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId('greet_slot_2').setLabel('Slot 2').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId('greet_slot_3').setLabel('Slot 3').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId('greet_ping_role').setLabel('Set Ping').setStyle(ButtonStyle.Secondary).toJSON()
                ]
            },
            {
                type: 1, // Action Row
                components: [
                    new ButtonBuilder().setCustomId('greet_dm_config').setLabel('DM Welcome').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId('greet_leave').setLabel('Toggle Goodbye').setStyle(settings.leave?.enabled ? ButtonStyle.Success : ButtonStyle.Danger).toJSON(),
                    new ButtonBuilder().setCustomId('greet_variables').setLabel('Variable Library').setStyle(ButtonStyle.Primary).toJSON(),
                    new ButtonBuilder().setCustomId('greet_reset_all').setLabel('Factory Reset').setStyle(ButtonStyle.Danger).toJSON()
                ]
            }
        ]
    };

    return builder;
}

function buildSlotConfig(slotId, slot) {
    const builder = {
        type: 17,
        accent_color: 0x2b2d31,
        components: [
            {
                type: 10,
                content: `## <:utility:1562334087887331333> **WELCOME ${slotId} | PROTOCOL**\n| ${slot.channelId ? 'Neural link established. System ready.' : 'No channel detected. Link offline.'}`
            },
            { type: 14, style: 1 },
            {
                type: 14,
                spacing: 2
            },
            {
                type: 10,
                content: `**CORE CONFIGURATION**\n` +
                    `**Channel:** ${slot.channelId ? `<#${slot.channelId}>` : '`Not Set`'}\n` +
                    `**Type:** \`${slot.type || 'None'}\` • **Status:** \`${slot.enabled ? 'Enabled' : 'Disabled'}\`\n` +
                    `**Auto-delete:** \`${slot.autodelete || 'Off'}\``
            },
            {
                type: 14,
                spacing: 1
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_type_simple_${slotId}`).setLabel('Simple').setStyle(slot.type === 'SIMPLE' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_embed_${slotId}`).setLabel('Embed').setStyle(slot.type === 'EMBED' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_canvas_${slotId}`).setLabel('Canvas').setStyle(slot.type === 'CANVAS' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_cv2_${slotId}`).setLabel('CV2').setStyle(slot.type === 'CV2' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON()
                ]
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_edit_channel_${slotId}`).setLabel('Channel').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_toggle_slot_${slotId}`).setLabel(slot.enabled ? 'Disable' : 'Enable').setStyle(slot.enabled ? ButtonStyle.Danger : ButtonStyle.Success).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_autodelete_${slotId}`).setLabel('Auto-delete').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_test_slot_${slotId}`).setLabel('Test').setStyle(ButtonStyle.Primary).toJSON()
                ]
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_reset_slot_${slotId}`).setLabel('Reset Slot').setStyle(ButtonStyle.Danger).toJSON(),
                    new ButtonBuilder().setCustomId('greet_back').setLabel('Back').setStyle(ButtonStyle.Secondary).toJSON()
                ]
            }
        ]
    };
    return builder;
}

function buildDMConfig(slot) {
    const builder = {
        type: 17,
        accent_color: 0x2b2d31,
        components: [
            {
                type: 10,
                content: `## <:utility:1562334087887331333> **DM WELCOME | PROTOCOL**\n| Direct messaging system for new members.`
            },
            { type: 14, style: 1 },
            {
                type: 14,
                spacing: 2
            },
            {
                type: 10,
                content: `**CORE CONFIGURATION**\n` +
                    `**Status:** \`${slot.enabled ? 'Enabled' : 'Disabled'}\`\n` +
                    `**Type:** \`${slot.type || 'None'}\``
            },
            {
                type: 14,
                spacing: 1
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_type_simple_dm`).setLabel('Simple').setStyle(slot.type === 'SIMPLE' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_embed_dm`).setLabel('Embed').setStyle(slot.type === 'EMBED' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_canvas_dm`).setLabel('Canvas').setStyle(slot.type === 'CANVAS' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_cv2_dm`).setLabel('CV2').setStyle(slot.type === 'CV2' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON()
                ]
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_toggle_dm`).setLabel(slot.enabled ? 'Disable' : 'Enable').setStyle(slot.enabled ? ButtonStyle.Danger : ButtonStyle.Success).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_test_dm`).setLabel('Test DM').setStyle(ButtonStyle.Primary).toJSON(),
                    new ButtonBuilder().setCustomId('greet_back').setLabel('Back').setStyle(ButtonStyle.Secondary).toJSON()
                ]
            }
        ]
    };
    return builder;
}

function buildLeaveConfig(slot) {
    const builder = {
        type: 17,
        accent_color: 0x2b2d31,
        components: [
            {
                type: 10,
                content: `## <:utility:1562334087887331333> **GOODBYE | PROTOCOL**\n| Automated departure system for members leaving.`
            },
            { type: 14, style: 1 },
            {
                type: 14,
                spacing: 2
            },
            {
                type: 10,
                content: `**CORE CONFIGURATION**\n` +
                    `**Status:** \`${slot.enabled ? 'Enabled' : 'Disabled'}\`\n` +
                    `**Channel:** ${slot.channelId ? `<#${slot.channelId}>` : '`Not Set`'}\n` +
                    `**Type:** \`${slot.type || 'None'}\``
            },
            {
                type: 14,
                spacing: 1
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_type_simple_leave`).setLabel('Simple').setStyle(slot.type === 'SIMPLE' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_embed_leave`).setLabel('Embed').setStyle(slot.type === 'EMBED' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_canvas_leave`).setLabel('Canvas').setStyle(slot.type === 'CANVAS' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_type_cv2_leave`).setLabel('CV2').setStyle(slot.type === 'CV2' ? ButtonStyle.Primary : ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_edit_channel_leave`).setLabel('Channel').setStyle(ButtonStyle.Secondary).toJSON()
                ]
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_toggle_leave`).setLabel(slot.enabled ? 'Disable' : 'Enable').setStyle(slot.enabled ? ButtonStyle.Danger : ButtonStyle.Success).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_test_leave`).setLabel('Test Goodbye').setStyle(ButtonStyle.Primary).toJSON(),
                    new ButtonBuilder().setCustomId('greet_back').setLabel('Back').setStyle(ButtonStyle.Secondary).toJSON()
                ]
            }
        ]
    };
    return builder;
}

function buildEmbedConfig(slotId, data, type = 'Embed') {
    const builder = {
        type: 17,
        accent_color: 0x2b2d31,
        components: [
            {
                type: 10,
                content: `## <:utility:1562334087887331333> **${type.toUpperCase()} ARCHITECT**\nCustomize the visual appearance for **Slot ${slotId}**.`
            },
            { type: 14, style: 1 },
            {
                type: 14,
                spacing: 2
            },
            {
                type: 10,
                content: `**METADATA & CONTENT**\n` +
                    `**Message:** ${data.message ? `\`${data.message.substring(0, 30)}...\`` : '`Not set`'}\n` +
                    `**Title:** \`${data.title || 'Not set'}\` • **Description:** ${data.description ? `\`${data.description.substring(0, 30)}...\`` : '`Not set`'}`
            },
            { type: 14, style: 1 },
            {
                type: 14,
                spacing: 2
            },
            {
                type: 10,
                content: `**VISUALS & ACCENTS**\n` +
                    `**Footer:** \`${data.footer || 'Not set'}\` • **Color:** \`${data.color || '#f9c314'}\`\n` +
                    `**Thumbnail:** \`${data.thumbnail === 'user' ? 'User' : data.thumbnail === 'server' ? 'Server' : 'Off'}\` • **Image:** \`${data.image ? 'Custom' : 'Off'}\``
            },
            {
                type: 14,
                spacing: 1
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_embed_edit_message_${slotId}`).setLabel('Message').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_embed_edit_title_${slotId}`).setLabel('Title').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_embed_edit_desc_${slotId}`).setLabel('Description').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_embed_edit_footer_${slotId}`).setLabel('Footer').setStyle(ButtonStyle.Secondary).toJSON()
                ]
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(`greet_embed_edit_thumb_${slotId}`).setLabel('Thumbnail').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_embed_edit_image_${slotId}`).setLabel('Image').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(`greet_embed_edit_color_${slotId}`).setLabel('Color').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId(slotId === 'dm' ? 'greet_test_dm' : (slotId === 'leave' ? 'greet_test_leave' : `greet_test_slot_${slotId}`)).setLabel('Test').setStyle(ButtonStyle.Primary).toJSON()
                ]
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId(slotId === 'dm' ? 'greet_dm_config' : (slotId === 'leave' ? 'greet_leave_config' : `greet_slot_${slotId}`)).setLabel('Back').setStyle(ButtonStyle.Secondary).toJSON(),
                    new ButtonBuilder().setCustomId('greet_variables').setLabel('Variables').setStyle(ButtonStyle.Primary).toJSON()
                ]
            }
        ]
    };
    return builder;
}

/**
 * Builds the actual message based on type
 */
function buildMessage(member, guild, slot) {
    const type = (slot.type || 'SIMPLE').toUpperCase();

    // Support multiple data structures for compatibility (Dashboard vs Command-line)
    let data = (slot.config && slot.config[type]) ? slot.config[type] : (slot.data || {});

    // If data is empty but slot has top-level message/embed, use them (Dashboard format)
    if (Object.keys(data).length === 0 && (slot.message || slot.embed || slot.title)) {
        data = {
            message: slot.message,
            embed: slot.embed,
            title: slot.title,
            description: slot.description,
            footer: slot.footer,
            color: slot.color,
            thumbnail: slot.thumbnail,
            image: slot.image,
            ...slot.embed // Spread embed if it exists at top level
        };
    }

    if (type === 'SIMPLE') {
        const content = replaceVars(data.message || 'Hey {user}, welcome to {server_name}!', member, guild);
        return { content: content || ' ' };
    }

    if (type === 'EMBED') {
        const { EmbedBuilder } = require('discord.js');
        const embed = new EmbedBuilder();

        const title = replaceVars(data.title || null, member, guild);
        if (title && title.trim().length > 0) {
            embed.setTitle(title);
        }

        const description = replaceVars(data.description || null, member, guild);
        if (description && description.trim().length > 0) {
            embed.setDescription(description);
        } else {
            // Fallback description to satisfy BASE_TYPE_REQUIRED and prevent crashes
            embed.setDescription(`Hey ${member.user}, welcome to **${guild.name}**!`);
        }

        const footer = replaceVars(data.footer || null, member, guild);
        if (footer && footer.trim().length > 0) {
            embed.setFooter({ text: footer });
        }

        if (data.author && data.author.trim().length > 0) {
            embed.setAuthor({ name: replaceVars(data.author, member, guild) });
        }
        const thumbnailRaw = replaceVars(data.thumbnail || null, member, guild);
        if (data.thumbnail === 'user') embed.setThumbnail(member.user.displayAvatarURL({ size: 1024, extension: 'png' }));
        else if (data.thumbnail === 'server') embed.setThumbnail(guild.iconURL({ size: 1024, extension: 'png' }));
        else if (thumbnailRaw && thumbnailRaw.startsWith('http')) embed.setThumbnail(thumbnailRaw);

        if (data.image) {
            const imageResolved = replaceVars(data.image, member, guild);
            if (imageResolved && imageResolved.startsWith('http')) embed.setImage(imageResolved);
        }
        embed.setTimestamp();

        if (data.color && data.color.toLowerCase() === 'none') {
            embed.setColor(null);
        } else {
            embed.setColor(data.color || '#f9c314');
        }

        return {
            content: data.message && data.message.trim().length > 0 ? replaceVars(data.message, member, guild) : null,
            embeds: [embed]
        };
    }

    if (type === 'CV2') {
        const { MessageFlags } = require('discord.js');
        const builder = new ContainerBuilder();

        // 1. Title
        if (data.title) {
            builder.addTextDisplayComponents(new TextDisplayBuilder().setContent(replaceVars(`## ${data.title}`, member, guild)));
        }

        // 3 & 4. Description and Thumbnail (inside a Section/Card)
        // Note: Cards require an accessory and at least one component.
        let thumbUrl = null;
        if (data.thumbnail) {
            if (data.thumbnail === 'user') thumbUrl = member.user.displayAvatarURL({ size: 1024, extension: 'png' });
            else if (data.thumbnail === 'server') thumbUrl = guild.iconURL({ size: 1024, extension: 'png' }) || 'https://cdn.discordapp.com/embed/avatars/0.png';
            else if (data.thumbnail.startsWith('http')) thumbUrl = data.thumbnail;
        }

        if (thumbUrl) {
            const section = new SectionBuilder();
            section.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbUrl));
            section.addTextDisplayComponents(new TextDisplayBuilder().setContent(data.description ? replaceVars(data.description, member, guild) : ' '));
            builder.addSectionComponents(section);
        } else if (data.description) {
            builder.addTextDisplayComponents(new TextDisplayBuilder().setContent(replaceVars(data.description, member, guild)));
        }

        // 5. Separator
        builder.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

        // 6. Image
        if (data.image && data.image.startsWith('http')) {
            builder.addMediaGalleryComponents(
                new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(data.image))
            );
        }

        // 7. Separator
        builder.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));


        // 8. Footer (with Automatic Timestamp)
        if (data.footer) {
            const timeStr = `<t:${Math.floor(Date.now() / 1000)}:f>`;
            builder.addTextDisplayComponents(new TextDisplayBuilder().setContent(replaceVars(`-# ${data.footer} • ${timeStr}`, member, guild)));
        }

        if (data.color && data.color.toLowerCase() === 'none') {
            builder.clearAccentColor();
        } else if (data.color) {
            const hex = data.color.replace('#', '');
            const dec = parseInt(hex, 16);
            if (!isNaN(dec)) builder.setAccentColor(dec);
        }

        const finalComponents = [];
        if (data.message && data.message.trim().length > 0) {
            finalComponents.push(new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(replaceVars(data.message, member, guild))));
        }
        finalComponents.push(builder);

        return { components: finalComponents, flags: MessageFlags.IsComponentsV2 };
    }

    // Default fallback
    return { content: `Hey <@${member.id}>, welcome to **${guild.name}**!` };
}

function buildHelpMenu() {
    const { EmbedBuilder } = require('discord.js');
    return new EmbedBuilder()
        .setTitle('Welcomer Commands')
        .setColor('#2b2d31')
        .setDescription(
            `**Setup**\n` +
            `\`greet setup\` — Interactive dashboard\n` +
            `\`greet channel [1|2|3] #channel\` — Set welcome channel\n` +
            `\`greet status [1|2|3]\` — Toggle slot on/off\n` +
            `\`greet autodelete [1|2|3] <time>\` — Auto-delete timer\n` +
            `\`greet test [1|2|3]\` — Send test message\n` +
            `\`greet config\` — View current configuration\n` +
            `\`greet reset [1|2|3]\` — Reset slot or all config\n` +
            `\`greet dm\` — Toggle DM welcome on/off\n` +
            `\`greet leave #channel\` — Set goodbye channel\n` +
            `\`greet help\` — Show this message\n\n` +
            `**Variables**\n` +
            `\`{user}\` \`{user_name}\` \`{user_id}\` \`{user_nick}\` \`{user_avatar}\`\n` +
            `\`{user_joindate}\` \`{user_createdate}\`\n` +
            `\`{server_name}\` \`{server_id}\` \`{server_membercount}\` \`{server_icon}\`\n` +
            `\`{server_boosts}\` \`{server_tier}\`\n` +
            `\`{inviter:name}\` \`{inviter:mention}\` \`{invites}\``
        );
}

function parseDuration(str) {
    if (!str || typeof str !== 'string' || str.toLowerCase() === 'off') return null;
    const timeMap = { 's': 1000, 'm': 60000, 'h': 3600000, 'd': 86400000 };
    const unit = str.slice(-1).toLowerCase();
    const value = parseInt(str.slice(0, -1));
    if (isNaN(value) || !timeMap[unit]) return null;
    return value * timeMap[unit];
}

function buildVariableLibrary() {
    const builder = {
        type: 17,
        accent_color: 0x2b2d31,
        components: [
            {
                type: 10,
                content: `## 📚 VARIABLE LIBRARY\nUse these placeholders in any message or embed field. They will be automatically replaced with the correct data.`
            },
            { type: 14, style: 1 },
            {
                type: 10,
                content: `### 👤 IDENTITY VARIABLES\n` +
                    `\`{user}\` • Mention the member\n` +
                    `\`{user_name}\` • Member's username\n` +
                    `\`{user_nick}\` • Member's nickname\n` +
                    `\`{user_tag}\` • Member's full tag\n` +
                    `\`{user_id}\` • Member's ID\n` +
                    `\`{user_avatar}\` • Member's avatar link`
            },
            {
                type: 14,
                spacing: 1
            },
            {
                type: 10,
                content: `### 🏠 SERVER VARIABLES\n` +
                    `\`{server}\` • Server name\n` +
                    `\`{server_id}\` • Server ID\n` +
                    `\`{server_icon}\` • Server icon link\n` +
                    `\`{server_owner}\` • Mention the owner\n` +
                    `\`{membercount}\` • Total members\n` +
                    `\`{position}\` • Join position (e.g. 1st, 2nd)`
            },
            {
                type: 14,
                spacing: 1
            },
            {
                type: 10,
                content: `### 🚀 BOOST VARIABLES\n` +
                    `\`{server_boosts}\` • Total server boosts\n` +
                    `\`{server_tier}\` • Current boost level (0-3)`
            },
            {
                type: 14,
                spacing: 1
            },
            {
                type: 10,
                content: `### 📅 TEMPORAL VARIABLES\n` +
                    `\`{user_joindate}\` • Member's join date\n` +
                    `\`{user_createdate}\` • Account creation date`
            },
            {
                type: 14,
                spacing: 1
            },
            {
                type: 10,
                content: `### 📈 GROWTH VARIABLES\n` +
                    `\`{inviter:name}\` • Inviter's username\n` +
                    `\`{inviter:mention}\` • Mention the inviter\n` +
                    `\`{invites}\` • Total invites of inviter\n\n` +
                    `-# All dates use Discord's dynamic timestamp format.`
            },
            {
                type: 1,
                components: [
                    new ButtonBuilder().setCustomId('greet_back').setLabel('Return to Dashboard').setStyle(ButtonStyle.Secondary).toJSON()
                ]
            }
        ]
    };
    return builder;
}

module.exports = {
    buildMainDashboard,
    buildSlotConfig,
    buildDMConfig,
    buildLeaveConfig,
    buildEmbedConfig,
    buildVariableLibrary,
    buildMessage,
    buildHelpMenu,
    replaceVars,
    parseDuration
};
