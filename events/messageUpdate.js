const { Events, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
const sniper = require('../utils/sniper');
const db = require('../utils/database');

const IMAGE_URL_REGEX = /https?:\/\/\S+\.(?:png|jpe?g|gif|webp|avif)(?:\?\S*)?/gi;

function getImageLinks(content, attachments) {
    const fromContent = content ? [...new Set(content.match(IMAGE_URL_REGEX) ?? [])] : [];
    const fromAttachments = [...attachments.values()]
        .filter(a => a.contentType?.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif)$/i.test(a.name ?? ''))
        .map(a => a.proxyURL || a.url);
    return [...fromAttachments, ...fromContent];
}

function getFileLinks(attachments) {
    return [...attachments.values()]
        .filter(a => !(a.contentType?.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif)$/i.test(a.name ?? '')))
        .map(a => `[\`${a.name}\`](${a.url})`);
}

module.exports = {
    name: Events.MessageUpdate,
    async execute(oldMessage, newMessage) {
        if (!oldMessage.guild) return;
        if (oldMessage.content === newMessage.content) return;
        if (oldMessage.partial) return;
        if (newMessage.author?.bot) return;

        // Store for edit-snipe
        sniper.setEdit(oldMessage.guild.id, oldMessage.channel.id, oldMessage);

        // ── MESSAGE LOG ─────────────────────────────────────────────────────
        const settings = db.get('server_logging', oldMessage.guild.id, {});
        const channelId = settings['message'];
        if (!channelId) return;

        const logChannel = oldMessage.guild.channels.cache.get(channelId);
        if (!logChannel) return;

        const trim = (s, len = 700) => s?.length > len ? s.slice(0, len) + '…' : (s || '*empty*');
        const ts = `<t:${Math.floor(Date.now() / 1000)}:F>`;
        const jumpUrl = newMessage.url;

        // Images and files from the new (current) message
        const imageLinks = getImageLinks(newMessage.content, newMessage.attachments);
        const fileLinks  = getFileLinks(newMessage.attachments);

        let extraLines = '';
        if (imageLinks.length > 0) {
            extraLines += `\n🖼️ **Images:** ${imageLinks.map((url, i) => `[Image ${i + 1}](${url})`).join(' • ')}`;
        }
        if (fileLinks.length > 0) {
            extraLines += `\n📎 **Files:** ${fileLinks.join(', ')}`;
        }

        const container = new ContainerBuilder()
            .setAccentColor(0xFEE75C)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**✏️ Message Edited**`)
            )
            .addSeparatorComponents(
                new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Author:** <@${newMessage.author.id}> (\`${newMessage.author.tag}\`)\n` +
                    `**Channel:** <#${oldMessage.channel.id}> • [Jump to Message](${jumpUrl})\n\n` +
                    `**Before:**\n> ${trim(oldMessage.content).replace(/\n/g, '\n> ')}\n\n` +
                    `**After:**\n> ${trim(newMessage.content).replace(/\n/g, '\n> ')}` +
                    extraLines
                )
            )
            .addSeparatorComponents(
                new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# ${ts}`)
            );

        await logChannel.send({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] },
        }).catch(err => console.error('[MSG-LOG] Edit log failed:', err.message));
    },
};
