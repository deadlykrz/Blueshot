// The Blueshot - Core Instance
const { Client, GatewayIntentBits, Collection, disableValidators, SectionBuilder, ContainerBuilder, Events, Partials, SeparatorBuilder, SeparatorSpacingSize, ThumbnailBuilder, Options } = require('discord.js');
const mongoose = require('mongoose');

// 🛡️ Global Security Patch for Discord.js CV2 Builders
disableValidators();

// Database models are managed in utils/database.js

if (ThumbnailBuilder.prototype && ThumbnailBuilder.prototype.toJSON) {
    const originalToJSON = ThumbnailBuilder.prototype.toJSON;
    ThumbnailBuilder.prototype.toJSON = function () {
        // First, get what the original builder would have returned
        const original = originalToJSON.apply(this) || {};
        const data = this.data || {};

        // Extract URL from original JSON or internal properties
        const url = original.url || (original.media && original.media.url) || data.url || this._url || this.url || (data.media && data.media.url) || (this._data && this._data.url);

        if (!url) return null;

        return {
            type: 11,
            media: {
                type: 1, // Image
                url: url
            }
        };
    };
}

if (SectionBuilder.prototype && SectionBuilder.prototype.toJSON) {
    const originalSectionToJSON = SectionBuilder.prototype.toJSON;
    SectionBuilder.prototype.toJSON = function () {
        let res;
        try {
            res = { ...originalSectionToJSON.apply(this) };
        } catch (e) {
            const data = this.data || {};
            const components = data.components || this._components || this._items || this.components || [];
            res = {
                type: 9,
                components: components.map(c => c.toJSON ? c.toJSON() : (c.data || c))
            };
            const accessory = data.accessory || this._accessory || this.accessory;
            if (accessory) res.accessory = accessory.toJSON ? accessory.toJSON() : (accessory.data || accessory);
        }

        if (res) {
            res.type = 9;
            // Ensure all components in section are type 10 (Text Display)
            const rawComponents = res.components || res.items || (this.data && (this.data.components || this.data.items)) || this._components || this._items || [];
            res.components = rawComponents.map(c => {
                const json = c.toJSON ? c.toJSON() : c;
                if (typeof json !== 'object') return { type: 10, content: String(json) };
                json.type = 10;
                if (!json.content || typeof json.content !== 'string' || json.content.trim().length === 0) {
                    json.content = "ㅤ";
                }
                return json;
            });

            if (res.components.length === 0) res.components = [{ type: 10, content: "ㅤ" }];

            const accessory = (this.data && this.data.accessory) || this._accessory || this.accessory;
            // Only process if it's a real accessory with data/content
            if (accessory && typeof accessory === 'object' && (accessory.data || accessory.url || accessory._url || accessory.label || accessory.emoji)) {
                const accJSON = accessory.toJSON ? accessory.toJSON() : (accessory.data || accessory);
                if (accJSON && (accJSON.url || accJSON.media || accJSON.label || accJSON.emoji || accJSON.type)) {
                    // Force correct structure for thumbnails (Type 11)
                    if (accJSON.media || accJSON.url || accJSON.type === 11) {
                        const finalUrl = accJSON.url || (accJSON.media && accJSON.media.url) || accJSON.media;
                        res.accessory = {
                            type: 11,
                            media: {
                                type: 1,
                                url: (typeof finalUrl === 'string' && finalUrl.length > 5) ? finalUrl : null
                            }
                        };
                        // If no URL, we don't send the accessory
                        if (!res.accessory.media.url) delete res.accessory;
                    } else {
                        res.accessory = accJSON;
                        // Ensure buttons or other accessories have valid types
                        if (!res.accessory.type || res.accessory.type === 1) res.accessory.type = 2;

                        // Final safety: if it's a button but has no identifiable content, drop it
                        if (res.accessory.type === 2 && !res.accessory.label && !res.accessory.emoji && !res.accessory.custom_id) {
                            delete res.accessory;
                        }
                    }
                } else {
                    res.accessory = undefined;
                    delete res.accessory;
                }
            } else if (res && res.accessory !== undefined) {
                res.accessory = undefined;
                delete res.accessory;
            }

            // Final aggressive cleanup
            if (res && 'accessory' in res) {
                const acc = res.accessory;
                if (!acc || (typeof acc === 'object' && Object.keys(acc).length === 0) || !acc.type) {
                    const cleanRes = {};
                    for (const key in res) {
                        if (key === 'accessory') continue;
                        cleanRes[key] = res[key];
                    }
                    return cleanRes;
                }
            }
        }
        return res;
    };
}

if (ContainerBuilder.prototype && ContainerBuilder.prototype.toJSON) {
    const originalContainerToJSON = ContainerBuilder.prototype.toJSON;

    if (!ContainerBuilder.prototype.setAccentColor) {
        ContainerBuilder.prototype.setAccentColor = function (color) {
            this.data = this.data || {};
            this.data.accent_color = color;
            return this;
        };
    }

    ContainerBuilder.prototype.toJSON = function () {
        let res;
        try {
            res = originalContainerToJSON.apply(this);
        } catch (e) {
            const data = this.data || {};
            res = {
                type: 17,
                components: (data.components || this._components || this._items || []).map(c => c.toJSON ? c.toJSON() : (c.data || c))
            };
        }
        if (res) {
            res.type = 17;
            res.components = (res.components || []).map(c => c.toJSON ? c.toJSON() : c);
            const data = this.data || {};
            const accColor = data.accent_color || this.accent_color || this._accent_color || data.accentColor;
            if (accColor !== undefined) res.accent_color = accColor;
        }
        return res;
    };
}

const { ActionRowBuilder: ARB } = require('discord.js');
if (ARB.prototype && ARB.prototype.toJSON) {
    const originalARBToJSON = ARB.prototype.toJSON;
    ARB.prototype.toJSON = function () {
        try {
            return originalARBToJSON.apply(this);
        } catch (e) {
            const comps = this.components || (this.data && this.data.components) || [];
            return { type: 1, components: comps.map(c => c.toJSON ? c.toJSON() : c) };
        }
    };
}

const fs = require('fs');
const path = require('path');
const db = require('./utils/database');
const { Logger } = require('./utils/logger');

require('dotenv').config();

// Initialize High-Speed MongoDB
(async () => {
    await db.connect(process.env.MONGODB_URI);

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildModeration,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildMessageReactions,
        GatewayIntentBits.GuildPresences,
        GatewayIntentBits.GuildEmojisAndStickers,
    ],
    partials: [Partials.Message, Partials.Channel, Partials.Reaction, Partials.GuildMember, Partials.User],
    makeCache: Options.cacheWithLimits({
        MessageManager: 1000,
        ...Options.DefaultMakeCacheSettings
    })
});


const shardId = client.shard ? client.shard.ids[0] : 0;

client.commands = new Collection();
client.db = db;
client.logger = Logger;

// --- Command Analytics ---
const commandStats = {
    total: 0,
    daily: {} // format: "YYYY-MM-DD": count
};
client.commandStats = commandStats;

// Command stats are now managed via events/commandStats.js

// Periodic Stats Update for Dashboard
const os = require('os');
const DashboardSync = require('./utils/dashboardSync');
const updateGlobalStats = async () => {
    if (!client.isReady()) return;

    // Only Shard 0 updates the global dashboard stats to prevent race conditions
    if (client.shard && client.shard.ids[0] !== 0) return;

    try {
        let totalGuilds = client.guilds.cache.size;
        let totalUsers = client.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0);
        let activePlayers = client.poru.players.size;
        let guildIds = client.guilds.cache.map(g => g.id);

        // Aggregate data from all shards if sharding is active
        if (client.shard) {
            try {
                const results = await Promise.all([
                    client.shard.fetchClientValues('guilds.cache.size'),
                    client.shard.broadcastEval(c => c.guilds.cache.reduce((acc, guild) => acc + guild.memberCount, 0)),
                    client.shard.broadcastEval(c => c.poru.players.size),
                    client.shard.broadcastEval(c => c.guilds.cache.map(g => g.id))
                ]);
                totalGuilds = results[0].reduce((acc, count) => acc + count, 0);
                totalUsers = results[1].reduce((acc, count) => acc + count, 0);
                activePlayers = results[2].reduce((acc, count) => acc + count, 0);
                guildIds = results[3].flat();
            } catch (shardError) {
                // If sharding communication fails, abort updating global stats to prevent down-scaling
                console.error('[STATS] Shard aggregation failed, skipping stats update to prevent data corruption:', shardError);
                return;
            }
        }

        // Accurate CPU usage for the process
        const startUsage = process.cpuUsage();
        const startTime = process.hrtime();
        await new Promise(r => setTimeout(r, 100));
        const endUsage = process.cpuUsage(startUsage);
        const endTime = process.hrtime(startTime);
        const totalUsageTime = (endUsage.user + endUsage.system) / 1000;
        const totalTime = (endTime[0] * 1000 + endTime[1] / 1000000);
        const cpuPercent = Math.min(Math.round((totalUsageTime / totalTime) * 100), 100);

        let latency = 0;
        if (mongoose.connection.readyState === 1 && mongoose.connection.db) {
            const startPing = Date.now();
            await mongoose.connection.db.admin().ping();
            latency = Date.now() - startPing;
        }

        await client.db.set('global', 'stats', {
            guilds: totalGuilds,
            users: totalUsers,
            activePlayers: activePlayers,
            guildIds: guildIds,
            uptime: process.uptime(),
            cpu: cpuPercent || 1,
            latency: latency,
            commandUsage: commandStats,
            updatedAt: Date.now()
        });
    } catch (e) {
        if (e.name === 'MongoNetworkError' || e.name === 'MongoNetworkTimeoutError' || (e.message && (e.message.includes('PoolClearedOnNetworkError') || e.message.includes('ECONNRESET') || e.message.includes('server monitor timeout')))) {
            // Transient network error, ignore
        } else {
            console.error('[STATS] Failed to update global stats:', e);
        }
    }
};

client.dashboardSync = null; // Will be initialized after Poru

const ReactionSync = require('./utils/reactionSync');
client.reactionSync = null;

client.once(Events.ClientReady, () => {
    // Delay first stats update to ensure all shards are spawned
    setTimeout(updateGlobalStats, 10000);

    // Initialize Watchdogs (On all shards, so each shard handles its own guilds)
    client.reactionSync = new ReactionSync(client);
    client.reactionSync.startInterval(10000); // Sync every 10s
    client.reactionSync.syncAll(); // Initial sync

    setInterval(updateGlobalStats, 30000);
    setInterval(() => client.db.refreshCache(), 15000); // Live sync with Dashboard (Sync with TTL)
});

// --- Voice State Helper ---
client.getVoiceState = (guildId) => {
    const guild = client.guilds.cache.get(guildId);
    return guild?.members.me.voice?.channelId ? guild.members.me.voice : null;
};

// Load events
const eventsPath = path.join(__dirname, 'events');
const eventFiles = fs.readdirSync(eventsPath).filter(file => file.endsWith('.js'));
for (const file of eventFiles) {
    const filePath = path.join(eventsPath, file);
    const event = require(filePath);
    if (event.once) client.once(event.name, (...args) => event.execute(...args));
    else client.on(event.name, (...args) => event.execute(...args));
}

// Load commands
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));
for (const file of commandFiles) {
    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        client.commands.set(command.data.name, command);
    }
}
// client.logger.log(`Successfully loaded ${client.commands.size} commands`, "ready");

const { Poru, customFilter } = require('poru');
const { buildPlayerContainer } = require('./utils/playerUI');
const VoiceHealthMonitor = require('./utils/voiceHealthMonitor');
const AutoplayEngine = require('./utils/autoplay.js');

client.voiceHealth = new VoiceHealthMonitor(client);
client.autoplayEngine = new AutoplayEngine(client);

// ... (Lavalink node and events follow) ...

process.on('unhandledRejection', (reason, promise) => {
    if (reason && (
        reason.message?.includes('An unknown event') ||
        reason.toString().includes('An unknown event') ||
        reason.code === 'UND_ERR_CONNECT_TIMEOUT' ||
        reason.toString().includes('ConnectTimeoutError') ||
        reason.message?.includes('Unable to connect with') ||
        reason.toString().includes('Unable to connect with')
    )) return;
    console.error('[CRITICAL] Unhandled Rejection at:', promise, 'reason:', reason);
});

process.on('uncaughtException', (err) => {
    console.error('[CRITICAL] Uncaught Exception:', err);
});

const customNodes = db.get('global', 'custom_nodes', []);

const nodes = [
    { name: "Serenetia Lavalink (Main)", host: "lavalinkv4.serenetia.com", port: 443, password: "https://seretia.link/discord", secure: true, reconnectTries: 20 },
    { name: "MilloHost Fallback", host: "lava-v4.millohost.my.id", port: 443, password: "https://discord.gg/mjS5J2K3ep", secure: true, reconnectTries: 15 },
    ...customNodes
];

client.poru = new Poru(client, nodes, {
    library: 'discord.js',
    defaultPlatform: 'ytmsearch',
    customFilter: customFilter,
    send: (guildId, payload) => {
        const guild = client.guilds.cache.get(guildId);
        if (guild) guild.shard.send(payload);
    }
});

client.dashboardSync = new DashboardSync(client);

client.on('raw', (packet) => client.poru.packetUpdate(packet));

// --- Global Poru Override for 502 HTML Responses and Node Fallbacks ---
const originalResolve = client.poru.resolve.bind(client.poru);
client.poru.resolve = async function({ query, source, requester }, node) {
    if (!this.isActivated) throw new Error(`You have to init poru in your ready event`);
    
    const ResponseClass = require('poru').Response;
    const url = `/v4/loadtracks?identifier=${encodeURIComponent((this.startsWithMultiple(query, ["https://", "http://"]) ? '' : `${source || this?.options?.defaultPlatform || 'ytsearch'}:`) + query)}`;
    
    let targetNodes = node ? [node, ...this.leastUsedNodes.filter(n => n.name !== node.name)] : this.leastUsedNodes;
    if (targetNodes.length === 0) throw new Error("No nodes are available.");

    for (const n of targetNodes) {
        if (!n.isConnected) continue;
        try {
            const response = await n.rest.get(url);
            if (typeof response === 'string') continue;
            if (!response) continue;
            
            const res = new ResponseClass(response, requester);
            const loadType = res.loadType?.toUpperCase();
            if (loadType === 'EMPTY' || loadType === 'ERROR') continue; // Try next node
            
            return res;
        } catch (e) {
            continue; // Try next node on REST failure
        }
    }
    
    return new ResponseClass({ loadType: "empty", data: {} }, requester);
};

client.poru.on('nodeConnect', (node) => {
    if (shardId === 0) client.logger.log(`Connected to Node: ${node.name}`, "ready");
});
client.poru.on('nodeError', (node, error) => client.logger.log(`Error on Node ${node.name}: ${error.message}`, "error"));
client.poru.on('nodeReconnect', (node) => {
    if (shardId === 0) client.logger.log(`Reconnecting to Node: ${node.name}`, "warn");
});
client.poru.on('nodeDisconnect', (node, reason) => {
    if (shardId === 0) client.logger.log(`Disconnected from Node ${node.name}. Reason: ${reason}`, "warn");
});

client.poru.on('playerCreate', (player) => {
    client.voiceHealth.startMonitoring(player);
    client.voiceHealth.updateVoiceStatus(player);

    // Autoplay is ON by default (Automatic Recommendations)
    player.data.autoplayEnabled = false;

    // Extension: Autoplay Logic (Viora High-Performance Engine)
    player.autoplay = async function (track) {
        if (!this.data.autoplayEnabled) return;
        return client.autoplayEngine.discover(this, track);
    };

    // Override moveNode to properly sync voice states across nodes
    player.moveNode = async function(name) {
        const node = this.poru.nodes.get(name);
        if (!node || node.name === this.node.name) return this;
        if (!node.isConnected) throw new Error("Provided Node is not connected");
        try {
            await this.node.rest.destroyPlayer(this.guildId).catch(() => {});
            this.poru.players.delete(this.guildId);
            this.node = node;
            this.poru.players.set(this.guildId, this);
            
            if (this.connection && this.connection.voice && this.connection.voice.sessionId) {
                await this.node.rest.updatePlayer({
                    guildId: this.guildId,
                    data: { voice: this.connection.voice }
                });
            }
            return await this.restart();
        } catch (e) {
            await this.destroy();
            throw e;
        }
    };
});

client.poru.on('playerDestroy', (player) => {
    client.voiceHealth.stopMonitoring(player.guildId);
    client.voiceHealth.clearVoiceStatus(player.voiceChannel);
    if (client.dashboardSync) client.dashboardSync.clearState(player.guildId);
    if (player.data.playerInterval) {
        clearInterval(player.data.playerInterval);
        delete player.data.playerInterval;
    }
});

client.poru.on('trackStart', async (player, track) => {
    if (!track || !track.info) return;
    player.data.lastTrack = track; // Proactively save for autoplay/history
    if (!player.data.history) player.data.history = [];
    player.data.history.push({ title: track.info.title, uri: track.info.uri });
    if (player.data.history.length > 20) player.data.history.shift();

    client.voiceHealth.updateVoiceStatus(player);
    const { MessageFlags, ContainerBuilder, TextDisplayBuilder } = require('discord.js');

    // Extract Accent Color via Vibrant
    if (!track.info.accentColor) {
        try {
            const { Vibrant } = require('node-vibrant/node');
            const videoId = track.info.uri.match(/(?:youtu\.be\/|youtube\.com(?:\/embed\/|\/v\/|\/watch\?v=|\/watch\?.+&v=))([\w-]{11})/)?.[1];
            const rawThumb = track.info.image || track.info.artworkUrl || track.info.thumbnail;
            const thumbnail = (rawThumb && typeof rawThumb === 'string' && rawThumb.length > 10 && !rawThumb.includes('1x1.png')) ? rawThumb : (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

            if (thumbnail) {
                const palette = await Vibrant.from(thumbnail).getPalette();
                if (palette.Vibrant) {
                    track.info.accentColor = parseInt(palette.Vibrant.hex.replace('#', ''), 16);
                }
            }
        } catch (e) {
            console.error('[UI] Vibrant extraction failed:', e.message);
        }
    }

    // Ensure monitoring is active
    client.voiceHealth.startMonitoring(player);

    if (player.data.playerMessage) {
        try { await player.data.playerMessage.delete().catch(() => { }); } catch (e) { }
        player.data.playerMessage = null;
    }
    const { buildPlayerPayload } = require('./utils/playerUI');
    const payload = await buildPlayerPayload(player, null, true); // true = generateImage
    const channel = client.channels.cache.get(player.textChannel);
    if (channel && payload) {
        player.data.currentMenu = 'player';
        
        try {
            const message = await channel.send(payload);
            if (message) {
                player.data.playerMessage = message;
                player.data.lastPayloadJSON = JSON.stringify(payload);

                // Initialize and Update History
                if (!player.data.history) player.data.history = [];
                // Check if last track is same to avoid duplicates on loop
                const lastTrack = player.data.history[0];
                if (!lastTrack || lastTrack.uri !== track.info.uri) {
                    player.data.history.unshift({
                        title: track.info.title,
                        author: track.info.author,
                        uri: track.info.uri,
                        length: track.info.length
                    });
                    if (player.data.history.length > 20) player.data.history.pop();
                }

                if (player.data.playerInterval) clearInterval(player.data.playerInterval);
                const interval = setInterval(async () => {
                    if (!player.isPlaying || !player.currentTrack || player.currentTrack.info.uri !== track.info.uri) {
                        clearInterval(interval);
                        delete player.data.playerInterval;
                        return;
                    }
                    if (player.data.currentMenu && player.data.currentMenu !== 'player') return;

                    // Only update UI if the payload content actually changed
                    const editPayload = await buildPlayerPayload(player, null, false);
                    try {
                        if (editPayload) {
                            const currentJSON = JSON.stringify(editPayload);
                            if (currentJSON !== player.data.lastPayloadJSON) {
                                player.data.lastPayloadJSON = currentJSON;
                                await message.edit(editPayload).catch(() => {});
                            }
                        }
                    } catch (e) { }
                }, 5000);
                player.data.playerInterval = interval;
            }
            if (client.dashboardSync) client.dashboardSync.syncPlayer(player);
        } catch (e) { console.error('[UI] Failed to send player UI via REST:', e); }
    }
});

client.poru.on('trackEnd', (player, track) => {
    const interval = player.data.playerInterval;
    if (interval) { clearInterval(interval); delete player.data.playerInterval; }

    if (!track || !track.info) return;
    // console.log(`[MUSIC] Track End: ${track.info.title}`);

    // Trigger Autoplay pre-buffering early if queue length is low
    if (player.data.autoplayEnabled && player.queue.length <= 1) {
        // Prevent duplicate calls if discovery is already running for this guild
        player.autoplay(track);
    }

    if (client.dashboardSync) client.dashboardSync.syncPlayer(player);
});

client.poru.on('trackError', (player, track, error) => {
    player.skip();
    if (!track || !track.info) return;

    const channel = client.channels.cache.get(player.textChannel);
    const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
    try {
        const errContainer = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> Music Sync Failed`), new TextDisplayBuilder().setContent(`Skipping \`${track.info.title}\` because Lavalink could not stream it.`));
        if (channel) channel.send({ components: [errContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(console.error);
    } catch (e) { if (channel) channel.send(`<:sym_crossCyan:1562333934954610749> **Music Sync Failed:** Skipping \`${track.info.title}\` because Lavalink could not stream it.`).catch(console.error); }
});

client.poru.on('trackStuck', (player, track, _threshold) => {
    player.skip();
    if (!track || !track.info) return;

    const channel = client.channels.cache.get(player.textChannel);
    const { MessageFlags, ContainerBuilder, TextDisplayBuilder } = require('discord.js');
    try {
        const stuckContainer = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`⚠️ **Buffer Timeout:** Skipping track to keep playback active.`));
        if (channel) channel.send({ components: [stuckContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(console.error);
    } catch (e) { if (channel) channel.send(`⚠️ **Buffer Timeout:** Skipping track to keep playback active.`).catch(console.error); }
});

client.poru.on('queueEnd', (player) => {
    // console.log(`[MUSIC] Queue End for guild: ${player.guildId}`);

    // Autoplay fallback: if it's on, ensure we try to discovery before leaving
    if (player.data && player.data.autoplayEnabled) {
        const ref = player.data.lastTrack || player.currentTrack;
        if (ref) {
            // Clear the player UI message before autoplay so it doesn't get stuck if autoplay fails
            if (player.data.playerMessage) {
                player.data.playerMessage.delete().catch(() => { });
                player.data.playerMessage = null;
            }
            if (player.data.playerInterval) {
                clearInterval(player.data.playerInterval);
                delete player.data.playerInterval;
            }
            return player.autoplay(ref);
        }
    }

    // Clear the player UI message if it exists
    if (player.data.playerMessage) {
        player.data.playerMessage.delete().catch(() => { });
        player.data.playerMessage = null;
    }
    if (player.data.playerInterval) {
        clearInterval(player.data.playerInterval);
        delete player.data.playerInterval;
    }

    const channel = client.channels.cache.get(player.textChannel);
    if (channel) {
        const { MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        try {
            const endContainer = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<:BlueMusicNote:1562334206359502858> **Queue Ended**`),
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`Disconnecting due to inactivity.`)
                );

            channel.send({ components: [endContainer], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } }).catch(() => { });
        } catch (e) { channel.send(`<:BlueMusicNote:1562334206359502858> **Queue Ended**\nDisconnecting due to inactivity.`).catch(() => { }); }
    }

    client.voiceHealth.clearVoiceStatus(player.voiceChannel);

    // Safety Fallback: Ensure bot actually leaves VC
    const guild = client.guilds.cache.get(player.guildId);
    if (guild && guild.members.me.voice.channelId) {
        guild.members.me.voice.setChannel(null).catch(() => { });
    }

    player.destroy();
});

client.on('error', console.error);

const sniper = require('./utils/sniper');
client.on(Events.MessageDelete, (message) => {
    if (message.author?.bot || !message.guild || !message.content) return;
    sniper.setSnipe(message.guild.id, message.channel.id, message);
});

client.on(Events.MessageUpdate, (oldMessage, newMessage) => {
    if (oldMessage.author?.bot || !oldMessage.guild || oldMessage.content === newMessage.content) return;
    sniper.setEdit(oldMessage.guild.id, oldMessage.channel.id, oldMessage);
});

client.login(process.env.TOKEN);
})();
