const { Client } = require('discord.js');
const axios = require('axios');

/**
 * 🎨 Prime Emoji Storage Utility
 * Allows the bot to "clone" custom emojis from other servers into a private storage guild.
 * This enables the bot to use those emojis for reactions in ANY server.
 */
class EmojiStorage {
    async ensureEmoji(client, emojiId) {
        // 🚀 Optimization: Check if the bot already has access to this emoji globally
        const globalEmoji = client.emojis.cache.get(emojiId);
        if (globalEmoji) {
            console.log(`[EMOJI] Found global access to ${emojiId}, skipping clone.`);
            return {
                id: globalEmoji.id,
                identifier: `<${globalEmoji.animated ? 'a' : ''}:${globalEmoji.name}:${globalEmoji.id}>`
            };
        }

        const storageGuildIds = (process.env.EMOJI_GUILD_ID || '').split(',');
        if (storageGuildIds.length === 0) return null;

        let selectedGuild = null;
        let emojiName = `viora_${emojiId}`;

        // 1. Check if it already exists in ANY of our storage servers
        for (const id of storageGuildIds) {
            const guild = client.guilds.cache.get(id.trim());
            if (!guild) continue;
            
            const existing = guild.emojis.cache.find(e => e.name === emojiName);
            if (existing) {
                return {
                    id: existing.id,
                    identifier: `<${existing.animated ? 'a' : ''}:${existing.name}:${existing.id}>`
                };
            }
            
            // 2. While we are here, track the first guild that has space
            if (!selectedGuild) {
                const limit = guild.premiumTier === 3 ? 250 : guild.premiumTier === 2 ? 150 : guild.premiumTier === 1 ? 100 : 50;
                if (guild.emojis.cache.size < limit) {
                    selectedGuild = guild;
                }
            }
        }

        if (!selectedGuild) {
            console.error('[EMOJI] All storage servers are full! Add more server IDs to .env');
            return null;
        }

        const storageGuild = selectedGuild;

        try {
            const url = `https://cdn.discordapp.com/emojis/${emojiId}.png?size=128`;
            const response = await axios.get(url, { responseType: 'arraybuffer' });
            const buffer = Buffer.from(response.data, 'binary');
            
            const emoji = await storageGuild.emojis.create({ attachment: buffer, name: emojiName });
            return {
                id: emoji.id,
                identifier: `<:${emoji.name}:${emoji.id}>`
            };
        } catch (err) {
            try {
                const url = `https://cdn.discordapp.com/emojis/${emojiId}.gif?size=128`;
                const response = await axios.get(url, { responseType: 'arraybuffer' });
                const buffer = Buffer.from(response.data, 'binary');
                
                const emoji = await storageGuild.emojis.create({ attachment: buffer, name: emojiName });
                return {
                    id: emoji.id,
                    identifier: `<a:${emoji.name}:${emoji.id}>`
                };
            } catch (e) {
                console.error(`[EMOJI] Failed to clone ${emojiId}:`, e.message);
                return null;
            }
        }
    }

    async deleteEmoji(client, emojiId) {
        const storageGuildIds = (process.env.EMOJI_GUILD_ID || '').split(',');
        const emojiName = `viora_${emojiId}`;

        for (const id of storageGuildIds) {
            const guild = client.guilds.cache.get(id.trim());
            if (!guild) continue;
            
            const existing = guild.emojis.cache.find(e => e.name === emojiName);
            if (existing) {
                try {
                    await existing.delete();
                    console.log(`[EMOJI] Cleaned up storage for ${emojiId}`);
                    return true;
                } catch (e) { }
            }
        }
        return false;
    }

    /**
     * Parse emoji input from user
     */
    parseEmoji(emojiStr) {
        const customEmojiMatch = emojiStr.match(/<a?:.+:(\d+)>/);
        if (customEmojiMatch) return customEmojiMatch[1];
        if (emojiStr.match(/^\d+$/)) return emojiStr;
        return emojiStr; // Standard emoji
    }
}

module.exports = new EmojiStorage();
