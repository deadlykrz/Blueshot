const emojiStorage = require('./emojiStorage');

/**
 * 🛠️ Reaction Sync Watchdog
 * Ensures the bot has reacted to all messages configured in the Reaction Roles settings.
 * This handles "Ghost Settings" added via the dashboard where the bot hasn't reacted yet.
 */
class ReactionSync {
    constructor(client) {
        this.client = client;
        this.syncInProgress = new Set();
    }

    async syncAll() {
        if (!this.client.isReady()) return;
        
        const guilds = this.client.guilds.cache;

        for (const [guildId, guild] of guilds) {
            // Check for manual trigger
            const trigger = this.client.db.get('reactionroles_sync', guildId, { trigger: false });
            if (trigger.trigger) {
                console.log(`[RR-SYNC] Immediate sync triggered for ${guild.name}`);
                await this.syncGuild(guildId);
                // Reset trigger
                await this.client.db.set('reactionroles_sync', guildId, { lastSync: Date.now(), trigger: false });
            }
        }
    }

    async syncGuild(guildId) {
        if (this.syncInProgress.has(guildId)) return;
        this.syncInProgress.add(guildId);

        try {
            const rrData = this.client.db.get('reactionroles', guildId, {});
            const guild = this.client.guilds.cache.get(guildId);
            if (!guild) return;

            console.log(`[RR-SYNC] Processing Guild: ${guild.name}`);
            
            for (const [messageId, data] of Object.entries(rrData)) {
                try {
                    const channel = guild.channels.cache.get(data.channelId) || await guild.channels.fetch(data.channelId).catch(() => null);
                    if (!channel) continue;

                    // Force-fetch the message from Discord's API (not cache) so that
                    // r.me is always accurate. If we use a cached message, r.me can be
                    // stale (false) after a bot restart, causing the bot to re-react forever.
                    const message = await channel.messages.fetch(messageId, { force: true }).catch(() => null);
                    if (!message) continue;

                    for (const [emojiId, roleId] of Object.entries(data.reactions)) {
                        // Check if bot already reacted.
                        // - r.me is now accurate because we force-fetched above.
                        // - We also match by viora_<id> name: Discord preserves reaction
                        //   emoji names even after the source emoji is deleted from storage,
                        //   so this works correctly after cleanup.
                        const alreadyReacted = message.reactions.cache.some(r =>
                            r.me && (r.emoji.id === emojiId || r.emoji.name === `viora_${emojiId}`)
                        );

                        if (!alreadyReacted) {
                            console.log(`[RR-SYNC] Reacting with ${emojiId} in ${guild.name}`);
                            try {
                                // Try reacting directly first (works if bot is in the same server)
                                await message.react(emojiId);
                            } catch (e) {
                                // Direct react failed — emoji is from an external server.
                                // Clone it, react, then delete the clone to free the slot.
                                // The reaction persists on the message even after deletion,
                                // and r.emoji.name stays as viora_<id> for future checks.
                                if (emojiId.match(/^\d+$/)) {
                                    const cloned = await emojiStorage.ensureEmoji(this.client, emojiId);
                                    if (cloned) {
                                        await message.react(cloned.identifier).catch(() => {});
                                        // Safe to delete — Discord keeps the reaction data on the
                                        // message. Next sync will see r.emoji.name = viora_<id>
                                        // and r.me = true (via force-fetch), so it won't re-clone.
                                        await emojiStorage.deleteEmoji(this.client, emojiId);
                                    }
                                }
                            }
                        }
                    }
                } catch (err) { }
            }
        } finally {
            this.syncInProgress.delete(guildId);
        }
    }

    startInterval(ms = 10000) {
        setInterval(() => this.syncAll(), ms);
        console.log(`[RR-SYNC] Watchdog active (10s polling).`);
    }
}

module.exports = ReactionSync;
