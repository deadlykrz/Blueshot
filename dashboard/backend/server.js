const express = require('express');
const dns = require('node:dns');
const dnsPromises = require('node:dns/promises');

// 🌐 DNS Priority Patch (Fixes MongoDB SRV ECONNREFUSED)
dnsPromises.setServers(['8.8.8.8', '8.8.4.4']);
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');
const cors = require('cors');
const session = require('express-session');
const passport = require('passport');
const DiscordStrategy = require('passport-discord').Strategy;
const mongoose = require('mongoose');
const path = require('path');
const axios = require('axios');
const yts = require('yt-search');
const Premium = require('../../utils/premium');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });

// --- Global Axios Rate Limit & Error Retry Handler ---
// Automatically handles 429 rate limits, intermittent network issues, and 5xx server drops.
axios.interceptors.response.use(
    (response) => response,
    async (error) => {
        const { config, response } = error;

        // 1. Handle Rate Limiting (429)
        if (response && response.status === 429 && (!config._retryCount || config._retryCount < 5)) {
            config._retryCount = (config._retryCount || 0) + 1;
            const retryAfter = Math.ceil((response.data.retry_after || 1) * 1000) + 500; // Add 500ms buffer
            console.warn(`[DISCORD API] Rate limited (429) on ${config.url}. Retrying in ${retryAfter}ms... (Attempt ${config._retryCount})`);
            await new Promise(resolve => setTimeout(resolve, retryAfter));
            return axios(config);
        }

        // 2. Handle Intermittent Network Errors & Server Downtimes (500, 502, 503, 504)
        const isServerError = response && [500, 502, 503, 504].includes(response.status);
        const isNetworkError = !response && error.code && ['ECONNRESET', 'ETIMEDOUT', 'EADDRINUSE', 'ECONNREFUSED', 'ENOTFOUND'].includes(error.code);
        
        if ((isServerError || isNetworkError) && (!config._retryCount || config._retryCount < 3)) {
            config._retryCount = (config._retryCount || 0) + 1;
            const delay = Math.pow(2, config._retryCount) * 500; // Exponential Backoff: 1000ms, 2000ms, 4000ms...
            
            console.warn(`[DISCORD API] Intermittent error (${response ? response.status : error.code}) on ${config.url}. Retrying in ${delay}ms... (Attempt ${config._retryCount})`);
            await new Promise(resolve => setTimeout(resolve, delay));
            return axios(config);
        }

        return Promise.reject(error);
    }
);

const app = express();
const PORT = process.env.DASHBOARD_PORT || 2015;

// --- Simple In-Memory Cache for Discord Metadata ---
const channelCache = new Map();
const roleCache = new Map();
const CACHE_TTL = 15000; // 15 seconds

// MongoDB Connection (Use the same URI as the bot)
mongoose.connect(process.env.MONGODB_URI, {
    family: 4,
    maxPoolSize: 10,
    minPoolSize: 2,
    heartbeatFrequencyMS: 10000,
    serverSelectionTimeoutMS: 10000,
})
    .then(() => console.log('Dashboard connected to MongoDB'))
    .catch(err => {
        console.error('❌ MongoDB Connection Error:', err.message);
        process.exit(1);
    });

// Register Settings Schema
const Settings = mongoose.models.Settings || mongoose.model('Settings', new mongoose.Schema({
    module: String,
    guildId: String,
    settings: Object
}));

const SecurityLog = mongoose.models.SecurityLog || mongoose.model('SecurityLog', new mongoose.Schema({
    guildId: String,
    content: String,
    username: String,
    timestamp: { type: Date, default: Date.now }
}));

const MusicCommand = mongoose.models.MusicCommand || mongoose.model('MusicCommand', new mongoose.Schema({
    guildId: { type: String, required: true },
    command: { type: String, required: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now }
}));

// Passport Setup
passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((obj, done) => done(null, obj));

const scopes = ['identify', 'guilds'];

passport.use(new DiscordStrategy({
    clientID: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    callbackURL: process.env.REDIRECT_URI || `http://localhost:${PORT}/auth/discord/callback`,
    scope: scopes
}, (accessToken, refreshToken, profile, done) => {
    process.nextTick(() => done(null, profile));
}));

app.use(cors({
    origin: true, // Allow all origins in production, handled by session
    credentials: true
}));

app.use(express.json());
app.use(session({
    secret: process.env.SESSION_SECRET || 'blueshot-prime-secret',
    resave: false,
    saveUninitialized: false
}));

app.use(passport.initialize());
app.use(passport.session());

// Auth Routes
app.get('/auth/discord', passport.authenticate('discord'));
app.get('/auth/discord/callback', passport.authenticate('discord', {
    failureRedirect: '/'
}), (req, res) => {
    res.redirect(`${process.env.FRONTEND_URL || ''}/dashboard`);
});

app.get('/auth/logout', (req, res) => {
    req.logout(() => {
        res.redirect(process.env.FRONTEND_URL || '/');
    });
});

app.get('/api/user/info', (req, res) => {
    if (req.user) {
        // Include premium status for the user
        const isPremium = Premium.isPremiumUser(req.user.id);
        res.json({ ...req.user, isPremium });
    } else {
        res.status(401).json({ error: 'Unauthorized' });
    }
});

// Bot owner profile route
app.get('/api/user/resolve/owner', async (req, res) => {
  try {
    const ownerId = process.env.OWNER_ID;
    const response = await axios.get(`https://discord.com/api/v10/users/${ownerId}`, {
      headers: { Authorization: `Bot ${process.env.TOKEN}` }
    });
    res.json(response.data);
  } catch (err) {
    console.error('[OWNER FETCH ERROR]', err.message);
    res.status(500).json({ error: 'Failed to fetch owner info' });
  }
});

app.get('/api/premium/status/:guildId', async (req, res) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const userId = req.user.id;
        const { guildId } = req.params;

        // 1. Bot owner always has premium
        if (userId === process.env.OWNER_ID) {
            return res.json({ isPremium: true, userPremium: true, guildPremium: false });
        }

        // 2. Check bot_profiles for Developer/Owner rank
        const botProfile = await Settings.findOne({ module: 'bot_profiles', guildId: userId }).lean();
        if (botProfile && (botProfile.settings?.rank === 'Owner' || botProfile.settings?.rank === 'Developer')) {
            return res.json({ isPremium: true, userPremium: true, guildPremium: false });
        }

        // 3. Check premium_user in MongoDB
        let isUserPremium = false;
        const userDoc = await Settings.findOne({ module: 'premium_user', guildId: userId }).lean();
        if (userDoc && (userDoc.settings.expiry === -1 || userDoc.settings.expiry > Date.now())) {
            isUserPremium = true;
        }

        // 4. Check premium_guild in MongoDB
        let isGuildPremium = false;
        const guildDoc = await Settings.findOne({ module: 'premium_guild', guildId }).lean();
        if (guildDoc && (guildDoc.settings.expiry === -1 || guildDoc.settings.expiry > Date.now())) {
            isGuildPremium = true;
        }

        res.json({
            isPremium: isUserPremium || isGuildPremium,
            userPremium: isUserPremium,
            guildPremium: isGuildPremium
        });
    } catch (err) {
        console.error('[PREMIUM CHECK ERROR]', err.message);
        res.status(500).json({ error: 'Failed to check premium status' });
    }
});

// Bot Stats API
app.get('/api/bot/stats', async (req, res) => {
    try {
        const Settings = mongoose.model('Settings');
        const statsDoc = await Settings.findOne({ module: 'global', guildId: 'stats' });
        const stats = statsDoc ? statsDoc.settings : { guilds: 0, users: 0, activePlayers: 0 };

        res.json({
            guilds: stats.guilds || 0,
            users: stats.users || 0,
            activePlayers: stats.activePlayers || 0,
            uptime: stats.uptime || 0,
            cpu: stats.cpu || 0,
            latency: stats.latency || 0,
            commandUsage: stats.commandUsage || { total: 0, daily: {} },
            memory: process.memoryUsage().rss
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch stats' });
    }
});

// Guilds API
app.get('/api/user/guilds', async (req, res) => {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    try {
        const Settings = mongoose.model('Settings');
        const statsDoc = await Settings.findOne({ module: 'global', guildId: 'stats' });
        const botGuildIds = statsDoc ? statsDoc.settings.guildIds || [] : [];

        // Filter guilds: User must be Admin/Owner AND Bot must be present
        const filteredGuilds = req.user.guilds.filter(g => {
            const isOwner = g.owner === true;
            // Permission bit 0x8 is ADMINISTRATOR
            const isAdmin = (BigInt(g.permissions) & BigInt(0x8)) === BigInt(0x8);
            const isBotPresent = botGuildIds.includes(g.id);

            return (isOwner || isAdmin) && isBotPresent;
        });

        if (filteredGuilds.length === 0 && botGuildIds.length > 0) {
            console.log(`[DASHBOARD] No matching guilds found for user ${req.user.username}. (Total bot guilds: ${botGuildIds.length})`);
        }

        // Add additional permission metadata for the frontend
        const guildsWithPerms = await Promise.all(filteredGuilds.map(async (g) => {
            const antinukeSettings = await Settings.findOne({ module: 'antinuke', guildId: g.id });
            const extraOwners = antinukeSettings?.settings?.extraowners || [];

            const isBotOwner = req.user.id === process.env.OWNER_ID;
            const isServerOwner = g.owner;
            const isExtraOwner = extraOwners.includes(req.user.id);

            return {
                ...g,
                canManageSecurity: isBotOwner || isServerOwner || isExtraOwner
            };
        }));

        res.json(guildsWithPerms);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to fetch guilds' });
    }
});


app.get('/api/guild/:guildId', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    const { guildId } = req.params;

    try {
        // Fetch real-time data from Discord REST API
        const response = await axios.get(`https://discord.com/api/v10/guilds/${guildId}?with_counts=true`, {
            headers: { Authorization: `Bot ${process.env.TOKEN}` }
        });

        const guild = response.data;
        res.json({
            id: guild.id,
            name: guild.name,
            icon: guild.icon,
            memberCount: guild.approximate_member_count || '0'
        });
    } catch (err) {
        console.error('Failed to fetch guild from Discord:', err.response?.data || err.message);
        // Fallback to session data
        const sessionGuild = req.user.guilds.find(g => g.id === guildId);
        if (!sessionGuild) return res.status(404).json({ error: 'Guild not found' });

        res.json({
            id: sessionGuild.id,
            name: sessionGuild.name,
            icon: sessionGuild.icon,
            memberCount: '1,337'
        });
    }
});

// --- Anti-Nuke Configuration API ---
app.get('/api/guild/:guildId/antinuke', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const antinuke = await Settings.findOne({ module: 'antinuke', guildId });
        res.json(antinuke?.settings || {
            enabled: false,
            panic: false,
            punishment: 'ban',
            extraowners: [],
            protections: {
                anti_ban: true, anti_unban: true, anti_kick: true,
                anti_bot: true, channel_protection: true, role_protection: true
            }
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
});

app.post('/api/guild/:guildId/antinuke', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const config = req.body;

        const antinukeDoc = await Settings.findOne({ module: 'antinuke', guildId });
        const extraOwners = antinukeDoc?.settings?.extraowners || [];

        const guild = req.user.guilds.find(g => g.id === guildId);
        const isBotOwner = req.user.id === process.env.OWNER_ID;
        const isServerOwner = guild?.owner;
        const isExtraOwner = extraOwners.includes(req.user.id);

        if (!isBotOwner && !isServerOwner && !isExtraOwner) {
            return res.status(403).json({ error: 'You do not have permission to manage security settings.' });
        }

        await Settings.findOneAndUpdate(
            { module: 'antinuke', guildId },
            { $set: { settings: config } },
            { upsert: true }
        );

        // Audit Log
        await SecurityLog.create({
            guildId,
            username: req.user.username,
            content: 'Updated Anti-Nuke configurations'
        });

        res.json({ success: true, message: 'Settings saved successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to save settings' });
    }
});

app.get('/api/bot/logs', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const logs = await SecurityLog.find().sort({ timestamp: -1 }).limit(50);
        res.json(logs);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch global logs' });
    }
});

app.get('/api/guild/:guildId/logs', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const logs = await SecurityLog.find({ guildId }).sort({ timestamp: -1 }).limit(20);
        res.json(logs);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch logs' });
    }
});

app.get('/api/bot/info', async (req, res) => {
    try {
        const response = await axios.get(`https://discord.com/api/v10/users/${process.env.CLIENT_ID}`, {
            headers: { Authorization: `Bot ${process.env.TOKEN}` }
        });
        res.json(response.data);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch bot info' });
    }
});

app.get('/api/user/resolve/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        const response = await axios.get(`https://discord.com/api/v10/users/${userId}`, {
            headers: { Authorization: `Bot ${process.env.TOKEN}` }
        });
        res.json(response.data);
    } catch (err) {
        res.status(404).json({ error: 'User not found' });
    }
});

// --- Automod Configuration API ---
app.get('/api/guild/:guildId/automod', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const automod = await Settings.findOne({ module: 'automod', guildId });
        res.json(automod?.settings || {
            enabled: false,
            punishment: 'timeout',
            timeoutDuration: 60,
            protections: {
                anti_spam: false,
                anti_caps: false,
                anti_link: false,
                anti_invites: false,
                anti_mention: false,
                anti_emoji: false,
                anti_nsfw: false
            },
            mentionLimit: 5,
            whitelist: {
                channels: [],
                roles: [],
                users: []
            }
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch automod settings' });
    }
});

// --- Welcomer Configuration API ---
app.get('/api/guild/:guildId/welcomer', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const config = await Settings.findOne({ module: 'welcomer', guildId });
        res.json(config?.settings || { enabled: false, message: 'Welcome {user} to {server}!', channelId: '', autoRoles: [] });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch welcomer settings' });
    }
});

app.post('/api/guild/:guildId/welcomer', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const config = req.body;

        // Safely merge incoming fields to prevent overwriting other Welcomer data (like dm, leave, pingRole)
        const updateDoc = {};
        for (const [key, value] of Object.entries(config)) {
            updateDoc[`settings.${key}`] = value;
        }

        // Save Welcomer Settings
        await Settings.findOneAndUpdate(
            { module: 'welcomer', guildId },
            { $set: updateDoc },
            { upsert: true }
        );

        // Sync with AutoRole module if roles are provided
        if (config.autoRoles) {
            const autoRoleData = {
                enabled: config.autoRoles.length > 0,
                roles: {
                    all: config.autoRoles,
                    humans: [],
                    bots: []
                }
            };
            await Settings.findOneAndUpdate(
                { module: 'autorole', guildId },
                { $set: { settings: autoRoleData } },
                { upsert: true }
            );
        }

        // Audit Log
        await SecurityLog.create({
            guildId,
            username: req.user.username,
            content: `Updated Welcomer configurations and Auto-Roles`
        });

        res.json({ success: true, message: 'Welcomer settings saved' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to save welcomer settings' });
    }
});

app.post('/api/guild/:guildId/welcomer/test', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const config = req.body;
        const WelcomerUI = require('../../utils/welcomerUI');

        const channelId = config.channelId;
        if (!channelId) return res.status(400).json({ error: 'No channel configured for testing' });

        // Build a mock member for variable replacement
        const mockMember = {
            id: req.user.id,
            user: {
                username: req.user.username,
                displayAvatarURL: () => `https://cdn.discordapp.com/avatars/${req.user.id}/${req.user.avatar}.png`
            },
            displayName: req.user.username,
            joinedTimestamp: Date.now(),
            displayAvatarURL: () => `https://cdn.discordapp.com/avatars/${req.user.id}/${req.user.avatar}.png`
        };

        // Fetch real-time data from Discord REST API for the test
        let realGuildName = 'Blueshot Test Server';
        let realMemberCount = 1337;
        let realIcon = null;

        try {
            const guildRes = await axios.get(`https://discord.com/api/v10/guilds/${guildId}?with_counts=true`, {
                headers: { Authorization: `Bot ${process.env.TOKEN}` }
            });
            realGuildName = guildRes.data.name;
            realMemberCount = guildRes.data.approximate_member_count || 0;
            realIcon = guildRes.data.icon;
        } catch (err) {
            console.error('Test Guild Fetch Failed:', err.message);
            const sessionGuild = req.user.guilds.find(g => g.id === guildId);
            if (sessionGuild) realGuildName = sessionGuild.name;
        }

        const mockGuild = {
            id: guildId,
            name: realGuildName,
            memberCount: realMemberCount,
            iconURL: () => realIcon ? `https://cdn.discordapp.com/icons/${guildId}/${realIcon}.png` : null,
            members: {
                me: {
                    displayAvatarURL: () => `https://cdn.discordapp.com/embed/avatars/0.png`
                }
            }
        };

        const payload = WelcomerUI.buildMessage(mockMember, mockGuild, {
            type: config.type || 'SIMPLE',
            data: {
                message: config.message,
                ...config.embed
            }
        });

        // Convert Builders to JSON if necessary
        if (payload.components) {
            payload.components = payload.components.map(c => c.toJSON ? c.toJSON() : c);
        }
        if (payload.embeds) {
            payload.embeds = payload.embeds.map(e => e.toJSON ? e.toJSON() : e);
        }

        const msgResponse = await axios.post(`https://discord.com/api/v10/channels/${channelId}/messages`, payload, {
            headers: { Authorization: `Bot ${process.env.TOKEN}` }
        });

        if (msgResponse.data && config.autodelete) {
            const delay = WelcomerUI.parseDuration(config.autodelete);
            if (delay) {
                setTimeout(async () => {
                    await axios.delete(`https://discord.com/api/v10/channels/${channelId}/messages/${msgResponse.data.id}`, {
                        headers: { Authorization: `Bot ${process.env.TOKEN}` }
                    }).catch(() => { });
                }, delay);
            }
        }

        res.json({ success: true, message: 'Test message transmitted' });
    } catch (err) {
        console.error('Test Failed:', err.response?.data || err.message);
        res.status(500).json({ error: err.response?.data?.message || 'Failed to send test message' });
    }
});

app.post('/api/guild/:guildId/automod', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const config = req.body;

        const antinukeDoc = await Settings.findOne({ module: 'antinuke', guildId });
        const extraOwners = antinukeDoc?.settings?.extraowners || [];

        const guild = req.user.guilds.find(g => g.id === guildId);
        const isBotOwner = req.user.id === process.env.OWNER_ID;
        const isServerOwner = guild?.owner;
        const isExtraOwner = extraOwners.includes(req.user.id);

        if (!isBotOwner && !isServerOwner && !isExtraOwner) {
            return res.status(403).json({ error: 'You do not have permission to manage automod settings.' });
        }

        await Settings.findOneAndUpdate(
            { module: 'automod', guildId },
            { $set: { settings: config } },
            { upsert: true }
        );

        // Audit Log
        await SecurityLog.create({
            guildId,
            username: req.user.username,
            content: 'Updated Automod configurations'
        });

        res.json({ success: true, message: 'Automod settings saved successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to save automod settings' });
    }
});

// --- Reaction Roles Configuration API ---
app.get('/api/guild/:guildId/reactionroles', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const rr = await Settings.findOne({ module: 'reactionroles', guildId });
        res.json(rr?.settings || {});
    } catch (err) {
        console.error('[DASHBOARD] RR Fetch Error:', err);
        res.status(500).json({ error: 'Failed to fetch reaction roles' });
    }
});

app.post('/api/guild/:guildId/reactionroles/create', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const { channelId, title, description, color, thumbnail, image, reactions } = req.body;

        if (!channelId || !description || !reactions || reactions.length === 0) {
            return res.status(400).json({ error: 'Missing required parameters' });
        }

        // 1. Send the message to Discord
        const embed = {
            description,
            color: parseInt(color.replace('#', ''), 16) || 0x00ffff,
            timestamp: new Date().toISOString()
        };
        if (title) embed.title = title;
        if (thumbnail) embed.thumbnail = { url: thumbnail };
        if (image) embed.image = { url: image };

        const msgResponse = await axios.post(`https://discord.com/api/v10/channels/${channelId}/messages`, {
            embeds: [embed]
        }, {
            headers: { Authorization: `Bot ${process.env.TOKEN}` }
        });

        const messageId = msgResponse.data.id;

        // 2. Add reactions
        for (const r of reactions) {
            let emoji = r.emoji;
            // Handle custom emojis <:name:id>
            const customMatch = r.emoji.match(/<a?:.+:(\d+)>/);
            if (customMatch) emoji = encodeURIComponent(`${r.emoji.split(':')[1]}:${customMatch[1]}`);
            else emoji = encodeURIComponent(emoji);

            await axios.put(`https://discord.com/api/v10/channels/${channelId}/messages/${messageId}/reactions/${emoji}/@me`, {}, {
                headers: { Authorization: `Bot ${process.env.TOKEN}` }
            }).catch(e => console.error(`Failed to add reaction ${r.emoji}:`, e.response?.data || e.message));
        }

        // 3. Save to database
        const rrDoc = await Settings.findOne({ module: 'reactionroles', guildId });
        const settings = rrDoc?.settings || {};

        settings[messageId] = { channelId, reactions: {} };
        for (const r of reactions) {
            let emoji = r.emoji;
            const customMatch = r.emoji.match(/<a?:.+:(\d+)>/);
            if (customMatch) emoji = customMatch[1];
            settings[messageId].reactions[emoji] = r.roleId;
        }

        await Settings.findOneAndUpdate(
            { module: 'reactionroles', guildId },
            { $set: { settings: settings } },
            { upsert: true }
        );

        // Audit Log
        await SecurityLog.create({
            guildId,
            username: req.user.username,
            content: `Created new Reaction Role vector in <#${channelId}> (MSG: ${messageId})`
        });

        res.json({ success: true, messageId });
    } catch (err) {
        console.error('RR Create Error:', err.response?.data || err.message);
        res.status(500).json({ error: 'Failed to deploy reaction vector' });
    }
});

app.post('/api/guild/:guildId/reactionroles', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const { messageId, emoji: rawEmoji, roleId, channelId } = req.body;

        // Extract ID if it's a custom emoji string <:name:id>
        let emoji = rawEmoji;
        const customEmojiMatch = rawEmoji.match(/<a?:.+:(\d+)>/);
        if (customEmojiMatch) {
            emoji = customEmojiMatch[1];
        }

        const guild = req.user.guilds.find(g => g.id === guildId);
        if (!guild && req.user.id !== process.env.OWNER_ID) return res.status(403).json({ error: 'Forbidden' });

        const rrDoc = await Settings.findOne({ module: 'reactionroles', guildId });
        const settings = rrDoc?.settings || {};

        if (!settings[messageId]) {
            settings[messageId] = { channelId, reactions: {} };
        }

        settings[messageId].reactions[emoji] = roleId;

        await Settings.findOneAndUpdate(
            { module: 'reactionroles', guildId },
            { $set: { settings: settings } },
            { upsert: true }
        );

        // Audit Log
        await SecurityLog.create({
            guildId,
            username: req.user.username,
            content: `Added reaction role mapping for message ${messageId}`
        });

        res.json({ success: true, message: 'Reaction role added' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to save reaction role' });
    }
});

app.delete('/api/guild/:guildId/reactionroles/:messageId/:emoji', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId, messageId, emoji } = req.params;

        const rrDoc = await Settings.findOne({ module: 'reactionroles', guildId });
        if (!rrDoc) return res.status(404).json({ error: 'No settings found' });

        const settings = rrDoc.settings;
        if (settings[messageId] && settings[messageId].reactions[emoji]) {
            delete settings[messageId].reactions[emoji];
            if (Object.keys(settings[messageId].reactions).length === 0) {
                delete settings[messageId];
            }

            await Settings.findOneAndUpdate(
                { module: 'reactionroles', guildId },
                { $set: { settings: settings } }
            );

            // Audit Log
            await SecurityLog.create({
                guildId,
                username: req.user.username,
                content: `Removed reaction role mapping for message ${messageId}`
            });
        }

        res.json({ success: true, message: 'Reaction role removed' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete reaction role' });
    }
});

app.get('/api/guild/:guildId/logs', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const logs = await SecurityLog.find({ guildId }).sort({ timestamp: -1 }).limit(100);
        res.json(logs);
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch logs' });
    }
});

app.get('/api/guild/:guildId/audit-logs', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const response = await axios.get(`https://discord.com/api/v10/guilds/${guildId}/audit-logs?limit=50`, {
            headers: { Authorization: `Bot ${process.env.TOKEN}` }
        });

        // Map user and target info for easier display
        const { audit_log_entries, users, webhooks, threads, application_commands, auto_moderation_rules, guild_scheduled_events } = response.data;

        const logs = audit_log_entries.map(entry => {
            const user = users.find(u => u.id === entry.user_id);
            return {
                ...entry,
                executor: user ? { username: user.username, avatar: user.avatar, id: user.id } : { username: 'Unknown System' },
                timestamp: new Date((Number(BigInt(entry.id) >> 22n) + 1420070400000)).toISOString() // Discord snowflake to date
            };
        });

        res.json(logs);
    } catch (err) {
        console.error('Failed to fetch Discord audit logs:', err.response?.data || err.message);
        res.status(500).json({ error: 'Failed to fetch Discord audit logs' });
    }
});

app.post('/api/guild/:guildId/reactionroles/sync', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        await Settings.findOneAndUpdate(
            { module: 'reactionroles_sync', guildId },
            { $set: { settings: { lastSync: Date.now(), trigger: true } } },
            { upsert: true }
        );
        res.json({ success: true, message: 'Sync triggered' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to trigger sync' });
    }
});

// --- Bot Settings API ---
app.get('/api/guild/:guildId/settings', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;

        // Fetch current nickname from Discord API
        let nickname = '';
        try {
            const memberRes = await axios.get(`https://discord.com/api/v10/guilds/${guildId}/members/${process.env.CLIENT_ID}`, {
                headers: { Authorization: `Bot ${process.env.TOKEN}` }
            });
            nickname = memberRes.data.nick || memberRes.data.user.global_name || memberRes.data.user.username;
        } catch (err) {
            console.error('Failed to fetch bot member info:', err.message);
        }

        // Fetch prefixes from DB
        const botSettings = await Settings.findOne({ module: 'bot_settings', guildId });
        const prefixes = botSettings?.settings?.prefixes || [process.env.PREFIX || '?'];

        res.json({
            nickname,
            prefixes
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch settings' });
    }
});

// --- Embed Creator API ---
app.get('/api/guild/:guildId/embed', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const config = await Settings.findOne({ module: 'embed_creator', guildId });
        res.json(config?.settings || {
            mode: 'Embed',
            channelId: '',
            config: {
                Embed: {
                    content: '',
                    title: '',
                    description: '',
                    color: '#00ffff',
                    footer: '',
                    author: '',
                    thumbnail: '',
                    image: ''
                },
                CV2: {
                    content: '',
                    title: '',
                    description: '',
                    color: '#00ffff',
                    footer: '',
                    author: '',
                    thumbnail: '',
                    image: ''
                }
            }
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch embed settings' });
    }
});

app.post('/api/guild/:guildId/embed', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const config = req.body;

        await Settings.findOneAndUpdate(
            { module: 'embed_creator', guildId },
            { $set: { settings: config } },
            { upsert: true }
        );

        res.json({ success: true, message: 'Embed configuration saved' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to save embed settings' });
    }
});

app.post('/api/guild/:guildId/embed/post', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const settings = req.body;
        const EmbedUI = require('../../utils/embedUI');

        const channelId = settings.channelId;
        if (!channelId) return res.status(400).json({ error: 'No channel selected' });

        const mode = settings.mode || 'Embed';
        const config = settings.config?.[mode] || {};

        // Validation: Discord rejects empty messages
        if (!config.content && !config.title && !config.description && !config.image) {
            return res.status(400).json({ error: 'Cannot deploy an empty message. Please add a title, description, or content.' });
        }

        // Build mock interaction-like object for variable replacement
        const mockInteraction = {
            member: {
                id: req.user.id,
                user: {
                    tag: req.user.username,
                    username: req.user.username
                }
            },
            guild: {
                name: 'Server',
                memberCount: 0,
                members: {
                    me: {
                        displayAvatarURL: () => `https://cdn.discordapp.com/embed/avatars/0.png`
                    }
                },
                iconURL: () => `https://cdn.discordapp.com/embed/avatars/0.png`
            }
        };

        // Fetch real guild info for better variables
        try {
            const gRes = await axios.get(`https://discord.com/api/v10/guilds/${guildId}?with_counts=true`, {
                headers: { Authorization: `Bot ${process.env.TOKEN}` }
            });
            mockInteraction.guild.name = gRes.data.name;
            mockInteraction.guild.memberCount = gRes.data.approximate_member_count || 0;
            if (gRes.data.icon) {
                mockInteraction.guild.iconURL = (opts) => `https://cdn.discordapp.com/icons/${guildId}/${gRes.data.icon}.${opts?.extension || 'png'}?size=${opts?.size || 1024}`;
            }
        } catch (e) { }

        const payload = EmbedUI.buildEmbedMessage(settings, mockInteraction);

        // Convert Builders to JSON
        if (payload.components) {
            payload.components = payload.components.map(c => c.toJSON ? c.toJSON() : c);
        }
        if (payload.embeds) {
            payload.embeds = payload.embeds.map(e => e.toJSON ? e.toJSON() : e);
        }

        // Clean up null fields to avoid Discord API errors
        if (!payload.content) delete payload.content;
        if (payload.embeds && payload.embeds.length === 0) delete payload.embeds;
        if (payload.components && payload.components.length === 0) delete payload.components;

        await axios.post(`https://discord.com/api/v10/channels/${channelId}/messages`, payload, {
            headers: {
                Authorization: `Bot ${process.env.TOKEN}`,
                'Content-Type': 'application/json'
            }
        });

        // Audit Log
        await SecurityLog.create({
            guildId,
            username: req.user.username,
            content: `Deployed custom embed to <#${channelId}>`
        });

        res.json({ success: true, message: 'Embed posted successfully' });
    } catch (err) {
        const errorData = err.response?.data;
        console.error('Embed Post Failed:', errorData || err.message);

        let errorMessage = 'Failed to post embed.';
        if (errorData?.code === 50013) errorMessage = 'Missing Permissions: The bot cannot send messages in that channel.';
        else if (errorData?.message) errorMessage = `Discord Error: ${errorData.message}`;

        res.status(500).json({ error: errorMessage });
    }
});

app.post('/api/guild/:guildId/settings', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const { nickname, prefixes } = req.body;

        // Update Nickname via Discord API (null/empty string resets)
        try {
            await axios.patch(`https://discord.com/api/v10/guilds/${guildId}/members/@me`, {
                nick: nickname || null
            }, {
                headers: { Authorization: `Bot ${process.env.TOKEN}` }
            });
        } catch (err) {
            console.error('Failed to update bot nickname:', err.response?.data || err.message);
        }

        // Update Prefixes in DB
        await Settings.findOneAndUpdate(
            { module: 'bot_settings', guildId },
            { $set: { settings: { prefixes } } },
            { upsert: true }
        );

        // Audit Log
        const logContent = nickname === '' ? 'Reset Bot Nickname' : `Updated Bot Identity/Prefixes (${prefixes.join(', ')})`;
        await SecurityLog.create({
            guildId,
            username: req.user.username,
            content: logContent
        });

        res.json({ success: true, message: 'Settings updated successfully' });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update settings' });
    }
});

// --- Music Control API ---
app.get('/api/guild/:guildId/music', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const musicState = await Settings.findOne({ module: 'music_state', guildId });
        res.json(musicState?.settings || {
            playing: false,
            currentTrack: null,
            queue: [],
            volume: 100,
            paused: false,
            loop: 'none',
            position: 0,
            autoplay: false
        });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch music state' });
    }
});

app.get('/api/guild/:guildId/channels', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const { type } = req.query; // 'voice', 'text', or undefined (default voice)

        // Check Cache
        const cacheKey = `${guildId}-${type || 'all'}`;
        const cached = channelCache.get(cacheKey);
        if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
            return res.json(cached.data);
        }

        const response = await axios.get(`https://discord.com/api/v10/guilds/${guildId}/channels`, {
            headers: { Authorization: `Bot ${process.env.TOKEN}` }
        });

        // Advanced Sorting: Category-aware
        const categories = response.data.filter(c => c.type === 4).sort((a, b) => a.position - b.position);
        const nonCategoryChannels = response.data.filter(c => c.type !== 4);

        let sorted = [];
        // 1. Add category-less channels first (at the top)
        const topLevel = nonCategoryChannels.filter(c => !c.parent_id).sort((a, b) => a.position - b.position);
        sorted.push(...topLevel);

        // 2. Add categories and their children
        for (const cat of categories) {
            const children = nonCategoryChannels.filter(c => c.parent_id === cat.id).sort((a, b) => a.position - b.position);
            // We only add the children to the list for RR
            sorted.push(...children);
        }

        // Apply final filter based on type requested
        if (!type || type === 'voice') {
            sorted = sorted.filter(c => c.type === 2 || c.type === 13);
        } else if (type === 'text') {
            sorted = sorted.filter(c => c.type === 0 || c.type === 5);
        }

        // Save to Cache
        channelCache.set(cacheKey, { data: sorted, timestamp: Date.now() });

        res.json(sorted);
    } catch (err) {
        console.error('Failed to fetch channels:', err);
        res.status(500).json({ error: 'Failed to fetch channels' });
    }
});

app.get('/api/guild/:guildId/roles', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;

        // Check Cache
        const cached = roleCache.get(guildId);
        if (cached && (Date.now() - cached.timestamp < CACHE_TTL)) {
            return res.json(cached.data);
        }

        const response = await axios.get(`https://discord.com/api/v10/guilds/${guildId}/roles`, {
            headers: { Authorization: `Bot ${process.env.TOKEN}` }
        });
        const roles = response.data;
        roles.sort((a, b) => b.position - a.position);

        // Save to Cache
        roleCache.set(guildId, { data: roles, timestamp: Date.now() });

        res.json(roles);
    } catch (err) {
        console.error('Failed to fetch roles:', err);
        res.status(500).json({ error: 'Failed to fetch roles' });
    }
});


app.post('/api/guild/:guildId/music/command', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { guildId } = req.params;
        const { command, data } = req.body;

        const newCommand = new MusicCommand({
            guildId,
            command,
            data: data || {}
        });
        await newCommand.save();

        res.json({ success: true, message: 'Command sent to bot' });
    } catch (err) {
        console.error('Failed to send music command:', err);
        res.status(500).json({ error: 'Failed to send command' });
    }
});

app.get('/api/music/search', async (req, res) => {
    if (!req.isAuthenticated()) return res.status(401).json({ error: 'Unauthorized' });
    try {
        const { query } = req.query;
        if (!query) return res.json([]);

        const r = await yts(query);
        const videos = r.videos.slice(0, 10).map(v => ({
            title: v.title,
            author: v.author.name,
            thumbnail: v.thumbnail || v.image,
            uri: v.url,
            length: v.seconds * 1000
        }));

        res.json(videos);
    } catch (err) {
        console.error('Search failed:', err);
        res.status(500).json({ error: 'Search failed' });
    }
});

// ---------------------------------------------------------
// PRODUCTION STATIC SERVING (For VPS/Hosting)
// ---------------------------------------------------------
const frontendPath = path.resolve(__dirname, '../frontend/dist');
console.log(`[BLUESHOT] Serving frontend from: ${frontendPath}`);
app.use(express.static(frontendPath));

// Catch-all route for React Router (must be LAST)
app.use((req, res, next) => {
    // Manually ignore API and assets if they weren't caught by earlier middleware
    if (req.path.startsWith('/api') || req.path.startsWith('/auth') || req.path.startsWith('/assets')) {
        return res.status(404).json({ error: 'Not found' });
    }

    const indexPath = path.join(frontendPath, 'index.html');
    if (!require('fs').existsSync(indexPath)) {
        console.error(`[DASHBOARD ERROR] index.html not found at: ${indexPath}`);
        return res.status(500).send('Frontend not built correctly');
    }

    res.sendFile('index.html', { root: frontendPath });
});

app.listen(PORT, () => {
    console.log(`\n🚀 [The Blueshot] Dashboard Online`);
    console.log(`🔗 Local:   http://localhost:${PORT}`);
    console.log(`🌐 VPS:     http://omega.vexanode.cloud:${PORT}\n`);
});
