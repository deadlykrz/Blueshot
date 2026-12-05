const { ShardingManager } = require('discord.js');
const path = require('path');
const dns = require('node:dns');
const dnsPromises = require('node:dns/promises');
const db = require('./utils/database');
require('dotenv').config();

// 🌐 DNS Priority Patch (Fixes MongoDB SRV ECONNREFUSED)
dnsPromises.setServers(['8.8.8.8', '8.8.4.4']);
if (dns.setDefaultResultOrder) dns.setDefaultResultOrder('ipv4first');

// Connect to DB to check guild count before sharding
db.connect(process.env.MONGODB_URI);

async function start() {
    // Wait for DB to be truly ready (up to 10s polling)
    let attempts = 0;
    while (!db.isReady && attempts < 20) {
        await new Promise(r => setTimeout(r, 500));
        attempts++;
    }

    const stats = db.get('global', 'stats', { guilds: 0 });
    const totalShards = stats.guilds >= 3000 ? Math.ceil(stats.guilds / 2500) : 1;

    console.log(`[MANAGER] Auto-Scale: Detected ${stats.guilds} guilds. Spawning ${totalShards} shard(s).`);

    const manager = new ShardingManager(path.join(__dirname, 'index.js'), {
        token: process.env.TOKEN,
        totalShards: totalShards,
    });

    manager.on('shardCreate', shard => {
        // console.log(`[MANAGER] Launched Shard ${shard.id}`);
    });

    manager.spawn().then(async () => {
        // This triggers ONLY when all shards are successfully spawned and ready
        setTimeout(async () => {
            try {
                // Fetch stats from shards
                const results = await Promise.all([
                    manager.fetchClientValues('user.tag'),
                    manager.fetchClientValues('user.id'),
                    manager.fetchClientValues('guilds.cache.size'),
                ]);

                const botTag = results[0][0];
                const botId = results[1][0];
                const shardStats = results[2];
                const totalGuilds = shardStats.reduce((acc, count) => acc + count, 0);
                const prefix = process.env.PREFIX || '/';

                // Colors & Formatting
                const line = '━'.repeat(50);
                const cyan = '\x1b[36m';
                const purple = '\x1b[35m';
                const green = '\x1b[32m';
                const reset = '\x1b[0m';

                console.clear();
                process.stdout.write('\x1Bc');

                console.log(`${purple}
  BBBBB   L      U   U  EEEEE  SSSS  H   H  OOOO  TTTTT
  B   B   L      U   U  E     S      H   H O    O   T
  BBBBB   L      U   U  EEEE   SSS   HHHHH O    O   T
  B   B   L      U   U  E         S  H   H O    O   T
  BBBBB   LLLLL   UUU   EEEEE SSSS   H   H  OOOO    T

  >> BLUESHOT: ONLINE & SYNCED${reset}`);
                console.log(`${cyan}${line}${line}${reset}`);
                console.log(`${green}» Bot Username:${reset}  ${botTag}`);
                console.log(`${green}» Client ID:${reset}     ${botId}`);
                console.log(`${green}» Total Shards:${reset}  ${manager.totalShards}`);
                console.log(`${green}» Total Guilds:${reset}  ${totalGuilds}`);
                console.log(`${green}» Prefix:${reset}        ${prefix}`);
                console.log(`${cyan}${line}${line}${reset}`);
                console.log(`${green}» STATUS: Neural Link Established. All systems operational.${reset}`);
                console.log(`${green}» High-Speed [DB] Engine Initialized (v2.0)`);

                for (let i = 0; i < shardStats.length; i++) {
                    console.log(`${green}» Shard [${i}]:${reset}  Active with ${shardStats[i]} servers.`);
                    console.log(`${cyan}${line}${line}${reset}`);
                    console.log(`${cyan}${line}${line}${reset}`);
                }
            } catch (err) {
                console.log(`[MANAGER] Banner Error: ${err.message}`);
            }
        }, 3000); // 3s stabilization delay
    }).catch(err => {
        console.error('[MANAGER] Error spawning shards:', err);
    });
}

start();
