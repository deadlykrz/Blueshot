const { Events, ActivityType, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { updateTopggStats } = require('../utils/topgg');

module.exports = {
    name: Events.ClientReady,
    once: true,
    async execute(client) {
        // --- ROTATING PRESENCE SYSTEM ---
        const shardId = client.shard ? client.shard.ids[0] : 0;
        const totalShards = client.shard ? client.shard.count : 1;

        // Format total user count as e.g. "8.1k" or "420"
        const formatCount = (n) => {
            if (n >= 1000) return (Math.floor(n / 100) / 10).toFixed(1) + 'k';
            return String(n);
        };

        const getTotalUsers = async () => {
            if (client.shard) {
                const req = await client.shard.broadcastEval(c => c.guilds.cache.reduce((acc, g) => acc + g.memberCount, 0));
                return req.reduce((acc, memberCount) => acc + memberCount, 0);
            }
            return client.guilds.cache.reduce((acc, g) => acc + g.memberCount, 0);
        };

        const activities = [
            { name: 'custom', type: ActivityType.Custom, state: 'The Blueshot | Aio' },
            { name: 'custom', type: ActivityType.Custom, state: `${shardId + 1}/${Math.max(totalShards, 2)} Shards` },
            async () => ({ name: 'custom', type: ActivityType.Custom, state: `${formatCount(await getTotalUsers())}+ users` })
        ];

        let activityIndex = 0;
        const updatePresence = async () => {
            const entry = activities[activityIndex];
            const activity = typeof entry === 'function' ? await entry() : entry;
            client.user.setPresence({ activities: [activity], status: 'dnd' });
            activityIndex = (activityIndex + 1) % activities.length;
        };
        updatePresence();
        setInterval(updatePresence, 15000);

        // Expose a targeted refresh so member events can update instantly when on the user-count slide
        client.refreshPresenceUserCount = async () => {
            const activity = { name: 'custom', type: ActivityType.Custom, state: `${formatCount(await getTotalUsers())}+ users` };
            client.user.setPresence({ activities: [activity], status: 'dnd' });
            activityIndex = 2; // next rotation continues from the slide after user count
        };

        // --- REBOOT CONFIRMATION ---
        const db = require('../utils/database');
        const rebootKeys = db.getAllKeysForModule('reboot');
        for (const guildId of rebootKeys) {
            const data = db.get('reboot', guildId);
            if (data && data.channelId && data.messageId) {
                const channel = client.channels.cache.get(data.channelId);
                if (channel) {
                    try {
                        const msg = await channel.messages.fetch(data.messageId);
                        if (msg) {
                            const success = new ContainerBuilder()
                                .addTextDisplayComponents(
                                    new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **The Blueshot is now back online.**`),
                                    new TextDisplayBuilder().setContent(`-# Reboot sequence completed in \`${((Date.now() - data.timestamp) / 1000).toFixed(1)}s\`.`)
                                );
                            await msg.edit({ components: [success], flags: MessageFlags.IsComponentsV2 }).catch(() => { });
                        }
                    } catch (e) { }
                }
            }
            await db.delete('reboot', guildId);
        }

        // --- TEAM PREMIUM SYNC SYSTEM ---
        const Premium = require('../utils/premium');
        const teamKeys = db.getAllKeysForModule('bot_profiles');
        const teamRanks = ['Owner', 'Developer', 'Admin', 'Staff', 'VIP'];
        let syncCount = 0;

        for (const userId of teamKeys) {
            const profile = db.get('bot_profiles', userId);
            if (profile && teamRanks.includes(profile.rank)) {
                if (!Premium.isPremiumUser(userId)) {
                    Premium.addPremiumUser(userId, -1); // Grant Lifetime Premium
                    syncCount++;
                }
            }
        }
        if (syncCount > 0) {
            console.log(`[READY] Team Premium Sync: Automatically granted Lifetime Premium to ${syncCount} ranked team members.`);
        }

        // --- BACKGROUND SERVICES ---
        if (client.poru) {
            client.poru.init(client);
            
            // Restore custom nodes after allowing time for database hydration
            setTimeout(() => {
                const customNodes = db.get('global', 'custom_nodes', []);
                for (const node of customNodes) {
                    if (!client.poru.nodes.has(node.name)) {
                        try {
                            client.poru.addNode(node);
                            console.log(`[READY] Restored custom node: ${node.name}`);
                        } catch (e) {
                            console.error(`[READY] Failed to restore custom node: ${node.name}`, e.message);
                        }
                    }
                }
            }, 5000);
        }

        const giveawayManager = require('../utils/giveawayManager');
        giveawayManager.init(client);

        const performCleanup = async () => {
            const guildModules = ['antinuke', 'automod', 'welcomer', 'prefixes', 'logging', 'autoreact', 'autorole', 'ignored_channels', 'mediachannel', 'tickets', 'identity', 'premium_guild'];
            let count = 0;
            for (const mod of guildModules) {
                const storedIds = db.getAllKeysForModule(mod);
                for (const id of storedIds) {
                    if (id === 'global') continue;
                    if (!client.guilds.cache.has(id)) {
                        let hasGuild = false;
                        if (client.shard) {
                            try {
                                const results = await client.shard.broadcastEval((c, guildId) => c.guilds.cache.has(guildId), { context: id });
                                hasGuild = results.some(r => r);
                            } catch (e) {
                                hasGuild = true; // Safe fallback if broadcast fails
                            }
                        }
                        
                        if (!hasGuild) {
                            // DISABLED FOR SAFETY: Do not wipe DB automatically on startup
                            // await db.delete(mod, id);
                            // count++;
                        }
                    }
                }
            }
            console.log(`[READY] All systems operational. Monitoring ${client.guilds.cache.size} servers.`);

        };

        setTimeout(performCleanup, 10000);
        setInterval(performCleanup, 43200000); // 12 Hours

        // --- AUTOMATED BACKUP SYSTEM (Blueshot Guardian) ---
        const BackupManager = require('../utils/backup');
        const AntiNuke = require('../utils/antinuke');

        const runSecurityScan = async () => {
            const guilds = client.guilds.cache;
            // console.log(`[GUARDIAN] Starting security scan for ${guilds.size} servers...`);
            for (const [id, guild] of guilds) {
                try {
                    const settings = AntiNuke.getSettings(id);
                    // 🛡️ Snapshot only if Antinuke is enabled (Legacy & New)
                    if (settings.enabled) {
                        await BackupManager.createSnapshot(guild);
                        // ⚡ Stagger backups to prevent API bursts
                        await new Promise(r => setTimeout(r, 1500));
                    }
                } catch (e) { }
            }
        };

        // 🚀 Initial Scan: Run immediately on startup to catch old servers
        setTimeout(runSecurityScan, 15000); // 15s delay to allow shards/cache to stabilize

        // --- INVITE TRACKER SYSTEM ---
        const InviteTracker = require('../utils/inviteTracker');
        const cacheInvites = async () => {
            for (const guild of client.guilds.cache.values()) {
                await InviteTracker.cacheInvites(guild);
                await new Promise(r => setTimeout(r, 1000));
            }
        };
        setTimeout(cacheInvites, 5000);

        // 🔄 Routine Maintenance: Every 30 minutes
        setInterval(runSecurityScan, 1000 * 60 * 30);

        // Update Top.gg stats on startup
        await updateTopggStats(client);
    },
};
