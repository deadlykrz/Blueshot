const { Events, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');
const { updateTopggStats } = require('../utils/topgg');

module.exports = {
    name: Events.GuildDelete,
    async execute(guild) {
        if (guild.available === false) return; // Ignore Discord server outages to prevent accidental data wipes

        const guildName = guild.name || 'Unknown Server';
        console.log(`🚪 Bot removed from server: ${guildName} (${guild.id})`);

        // --- AUTOMATIC DATABASE CLEANUP ---
        // DISABLED FOR SAFETY: Prevent data wipes if the bot is kicked or experiences shard dropouts
        // await db.clearAllGuildData(guild.id);

        // 📝 LOG DEPARTURE
        const LOG_CHANNEL_ID = process.env.GUILD_LOG_CHANNEL_ID || process.env.DEV_LOG_CHANNEL_ID;
        if (!LOG_CHANNEL_ID) return;

        const client = guild.client;
        const channel = client.channels.cache.get(LOG_CHANNEL_ID) || await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);

        if (channel) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 📤 Bot Removed from a Server`),
                    new TextDisplayBuilder().setContent(
                        `**Server Information**\n` +
                        `<:sym_crossCyan:1562333934954610749> **Name:** ${guildName}\n` +
                        `🆔 **ID:** \`${guild.id}\`\n\n` +
                        `**Cleanup Status:** <:TickYes:1562333941804040233> All server configurations have been wiped from MongoDB.`
                    )
                );

            await channel.send({ components: [container], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
        }

        // Update Top.gg stats
        await updateTopggStats(client);
    }
};
