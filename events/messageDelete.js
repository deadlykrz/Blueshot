const { Events, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
const sniper = require('../utils/sniper');
const db = require('../utils/database');

const IMAGE_URL_REGEX = /https?:\/\/\S+\.(?:png|jpe?g|gif|webp|avif)(?:\?\S*)?/gi;

module.exports = {
    name: Events.MessageDelete,
    async execute(message) {
        if (!message.guild) return;

        // Store for snipe command
        if (!message.partial) {
            sniper.setSnipe(message.guild.id, message.channel.id, message);
        }

        // ── MESSAGE LOG ─────────────────────────────────────────────────────
        // Try to fetch partial messages so we can log content for others' deleted messages
        if (message.partial) {
            try { message = await message.fetch(); } catch { /* message no longer available */ }
        }

        if (message.author?.bot) return;

        const settings = db.get('server_logging', message.guild.id, {});
        const channelId = settings['message'];
        if (!channelId) return;

        const logChannel = message.guild.channels.cache.get(channelId);
        if (!logChannel) return;

        const trim = (s, len = 900) => s?.length > len ? s.slice(0, len) + '…' : (s || '');
        const ts = `<t:${Math.floor(Date.now() / 1000)}:F>`;

        // If still partial after fetch (message not cached by Discord), log what we know
        const authorStr = message.author
            ? `<@${message.author.id}> (\`${message.author.tag}\`)`
            : '`Unknown (not cached)`';

        const content = message.content
            ? `> ${trim(message.content).replace(/\n/g, '\n> ')}`
            : '*Content not cached — message was not in bot memory*';

        // Image attachments → show as links
        const imageAttachments = [...message.attachments.values()].filter(a =>
            a.contentType?.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif)$/i.test(a.name ?? '')
        );

        // Other (non-image) attachments → clickable file links
        const otherAttachments = [...message.attachments.values()].filter(a =>
            !(a.contentType?.startsWith('image/') || /\.(png|jpe?g|gif|webp|avif)$/i.test(a.name ?? ''))
        );

        // Also pull image URLs embedded in the message text itself
        const contentImageUrls = message.content ? [...new Set(message.content.match(IMAGE_URL_REGEX) ?? [])] : [];

        // Combine all image sources, deduplicate
        const allImageLinks = [
            ...imageAttachments.map(a => a.proxyURL || a.url),
            ...contentImageUrls
        ];

        // Build extra lines for images & files
        let extraLines = '';
        if (allImageLinks.length > 0) {
            extraLines += `\n🖼️ **Images:** ${allImageLinks.map((url, i) => `[Image ${i + 1}](${url})`).join(' • ')}`;
        }
        if (otherAttachments.length > 0) {
            extraLines += `\n📎 **Files:** ${otherAttachments.map(a => `[\`${a.name}\`](${a.url})`).join(', ')}`;
        }

        const container = new ContainerBuilder()
            .setAccentColor(0xFEE75C)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**🗑️ Message Deleted**`)
            )
            .addSeparatorComponents(
                new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Author:** ${authorStr}\n` +
                    `**Channel:** <#${message.channel.id}>\n` +
                    `**Content:**\n${content}` +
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
        }).catch(err => console.error('[MSG-LOG] Delete log failed:', err.message));
    },
};
