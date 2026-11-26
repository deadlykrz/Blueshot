const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const os = require('os');
const { buildFooterButtons } = require('../utils/helpUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stats')
        .setDescription('Displays detailed bot and system statistics'),

    async execute(interaction) {
        const client = interaction.client;

        // Presence Stats
        let serverCount = client.guilds.cache.size;
        let userCount = client.guilds.cache.reduce((acc, g) => acc + (g.memberCount || 0), 0);
        let shardInfo = `${client.shard ? client.shard.ids[0] + 1 : 1}/${client.shard ? Math.max(client.shard.count, 2) : 2}`;

        // Music Stats
        let playerCount = client.poru?.players.size || 0;
        let playingCount = client.poru?.players ? Array.from(client.poru.players.values()).filter(p => p.isPlaying).length : 0;
        
        if (client.shard) {
            const servers = await client.shard.fetchClientValues('guilds.cache.size');
            serverCount = servers.reduce((acc, guildCount) => acc + guildCount, 0);

            const users = await client.shard.broadcastEval(c => c.guilds.cache.reduce((acc, g) => acc + (g.memberCount || 0), 0));
            userCount = users.reduce((acc, memberCount) => acc + memberCount, 0);

            if (client.poru) {
                const players = await client.shard.broadcastEval(c => c.poru?.players.size || 0);
                playerCount = players.reduce((acc, count) => acc + count, 0);

                const playing = await client.shard.broadcastEval(c => c.poru?.players ? Array.from(c.poru.players.values()).filter(p => p.isPlaying).length : 0);
                playingCount = playing.reduce((acc, count) => acc + count, 0);
            }
        }

        const idleCount = playerCount - playingCount;

        // Performance Stats
        const ping = client.ws.ping;
        const uptime = client.uptime;
        const seconds = Math.floor((uptime / 1000) % 60);
        const minutes = Math.floor((uptime / (1000 * 60)) % 60);
        const hours = Math.floor((uptime / (1000 * 60 * 60)) % 24);
        const days = Math.floor(uptime / (1000 * 60 * 60 * 24));
        const uptimeStr = days > 0 ? `${days}d ${hours}h ${minutes}m` : `${hours}h ${minutes}m ${seconds}s`;

        // Hardware Stats
        const cpuModel = os.cpus()[0].model.split(' ').slice(0, 3).join(' ');
        const cpuLoad = (os.loadavg()[0] * 10).toFixed(1);
        const ramUsage = (process.memoryUsage().rss / 1024 / 1024).toFixed(2);

        // Software Stats
        const osType = os.type() === 'Linux' ? 'Linux' : (os.type() === 'Darwin' ? 'macOS' : 'Windows');
        const nodeVersion = process.version;
        const djsVersion = `v${require('discord.js').version}`;

        const botStats = `\`\`\`ansi
\x1b[1;33m•   Presence        ::\x1b[0m
\x1b[1;37m  L  Servers         :   \x1b[1;37m${serverCount}\x1b[0m
\x1b[1;37m  L  Users           :   \x1b[1;37m${userCount}\x1b[0m
\x1b[1;37m  L  Shard           :   \x1b[1;37m${shardInfo}\x1b[0m
\x1b[1;33m•   Music           ::\x1b[0m
\x1b[1;37m  L  Players         :   \x1b[1;37m${playerCount}\x1b[0m
\x1b[1;37m  L  Playing         :   \x1b[1;37m${playingCount}\x1b[0m
\x1b[1;37m  L  Idle            :   \x1b[1;37m${idleCount}\x1b[0m
\x1b[1;33m•   Performance     ::\x1b[0m
\x1b[1;37m  L  Ping            :   \x1b[1;37m${ping}ms\x1b[0m
\x1b[1;37m  L  Uptime          :   \x1b[1;37m${uptimeStr}\x1b[0m
\`\`\``;

        const systemStats = `\`\`\`ansi
\x1b[1;33m•   Hardware        ::   \x1b[1;37m${cpuModel}\x1b[0m
\x1b[1;37m  L  CPU Load        :   \x1b[1;37m${cpuLoad}%\x1b[0m
\x1b[1;37m  L  Bot RAM         :   \x1b[1;37m${ramUsage} MB\x1b[0m
\x1b[1;33m•   Software        ::   \x1b[1;37m${osType}\x1b[0m
\x1b[1;37m  L  Node.js         :   \x1b[1;37m${nodeVersion}\x1b[0m
\x1b[1;37m  L  D.JS            :   \x1b[1;37m${djsVersion}\x1b[0m
\`\`\``;

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent('**Bot Statistics**'),
                new TextDisplayBuilder().setContent(botStats),
                new TextDisplayBuilder().setContent('**System Infrastructure**'),
                new TextDisplayBuilder().setContent(systemStats)
            );

        await interaction.reply({
            components: [container, buildFooterButtons(client)],
            flags: MessageFlags.IsComponentsV2,
        });
    },
};
