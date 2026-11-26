const axios = require('axios');

async function updateTopggStats(client) {
    const token = process.env.TOPGG_TOKEN;
    if (!token) return;

    try {
        let serverCount = client.guilds.cache.size;
        
        if (client.shard) {
            const servers = await client.shard.fetchClientValues('guilds.cache.size');
            serverCount = servers.reduce((acc, guildCount) => acc + guildCount, 0);
        }

        await axios.post(
            `https://top.gg/api/bots/${client.user.id}/stats`,
            { server_count: serverCount },
            { headers: { Authorization: token } }
        );
        console.log(`[TOP.GG] Successfully updated server count to ${serverCount}`);
    } catch (error) {
        console.error(`[TOP.GG] Failed to update stats:`, error.response ? error.response.data : error.message);
    }
}

module.exports = { updateTopggStats };
