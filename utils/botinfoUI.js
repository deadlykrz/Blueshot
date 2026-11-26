const {
    ContainerBuilder,
    TextDisplayBuilder,
    ButtonBuilder,
    ButtonStyle,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ActionRowBuilder,
    SectionBuilder,
    ThumbnailBuilder
} = require('discord.js');

const os = require('os');
const v = require('../package.json').version;

/**
 * 🤖 The Blueshot | Bot Info (Restored User Custom Emojis)
 */

function buildGeneralInfo(client, guildId) {
    const owner = client.ownerUser;
    const ownerName = owner ? `**${owner.displayName}** \`(@${owner.username})\`` : 'Unknown Developer';
    const ownerId = owner ? owner.id : (process.env.OWNER_ID || 'Unknown');

    const uptime = Math.floor(client.uptime / 1000);
    const h = Math.floor(uptime / 3600);
    const m = Math.floor((uptime % 3600) / 60);

    const section = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <a:A_cyanthunder:1562333997995003954> Blueshot | Core `),
            new TextDisplayBuilder().setContent(
                `### <a:doty:1562333961135325288> Intelligence Core\n` +
                `> **Lead:** ${ownerName}\n` +
                `> **ID:** \`${ownerId}\`\n\n` +
                `### <a:doty:1562333961135325288> Build Metadata\n` +
                `> **Version:** \`${v}\`\n` +
                `> **Runtime:** \`Node.js ${process.version}\`\n` +
                `> **Engine:** \`discord.js v${require('discord.js').version}\``
            ),
            new TextDisplayBuilder().setContent(`-# Deployment Uptime: \`${h}h ${m}m\``)
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(client.user.displayAvatarURL({ size: 1024, extension: 'png' })));

    return new ContainerBuilder()
        .addSectionComponents(section)
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(buildNavigationRow('general'));
}

function buildSystemStats(client) {
    const memory = process.memoryUsage();
    const usedMemory = (memory.heapUsed / 1024 / 1024).toFixed(2);
    const totalMemory = (os.totalmem() / 1024 / 1024 / 1024).toFixed(2);

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <a:A_cyanthunder:1562333997995003954> Blueshot | Technical Health`),
            new TextDisplayBuilder().setContent(
                `### <a:doty:1562333961135325288> Resource Allocation\n` +
                `> **Heap Memory:** \`${usedMemory} MB\`\n` +
                `> **OS Capacity:** \`${totalMemory} GB RAM\`\n` +
                `> **API Latency:** \`${client.ws.ping}ms\`\n\n` +
                `### <a:doty:1562333961135325288> Infrastructure\n` +
                `> **CPU:** \`${os.cpus()[0].model.split('@')[0].trim()}\`\n` +
                `> **Cores:** \`${os.cpus().length} vCPUs\`\n` +
                `> **Kernel:** \`${os.type()} ${os.release().slice(0, 5)}\``
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(buildNavigationRow('system'));
}

async function buildPerformance(client) {
    let totalGuilds = client.guilds.cache.size;
    let totalUsers = client.guilds.cache.reduce((acc, guild) => acc + (guild.memberCount || 0), 0);
    let totalChannels = client.channels.cache.size;
    let totalPlayers = client.poru?.players?.size || 0;

    if (client.shard) {
        const guildCounts = await client.shard.fetchClientValues('guilds.cache.size');
        totalGuilds = guildCounts.reduce((acc, count) => acc + count, 0);

        const userCounts = await client.shard.broadcastEval(c => c.guilds.cache.reduce((acc, g) => acc + (g.memberCount || 0), 0));
        totalUsers = userCounts.reduce((acc, count) => acc + count, 0);

        const channelCounts = await client.shard.fetchClientValues('channels.cache.size');
        totalChannels = channelCounts.reduce((acc, count) => acc + count, 0);

        if (client.poru) {
            const playerCounts = await client.shard.broadcastEval(c => c.poru?.players.size || 0);
            totalPlayers = playerCounts.reduce((acc, count) => acc + count, 0);
        }
    }

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <a:A_cyanthunder:1562333997995003954> Blueshot | Global Reach`),
            new TextDisplayBuilder().setContent(
                `### <a:doty:1562333961135325288> Network Statistics\n` +
                `> **Guilds:** \`${totalGuilds.toLocaleString()}\` Servers\n` +
                `> **Users:** \`${totalUsers.toLocaleString()}\` Active\n` +
                `> **Channels:** \`${totalChannels.toLocaleString()}\` Indexed\n\n` +
                `### <a:doty:1562333961135325288> Music Cluster\n` +
                `> **Active Nodes:** \`${totalPlayers}\` Instances\n` +
                `> **Lavalink:** \`Connected (Secure)\``
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(buildNavigationRow('performance'));
}

function buildNavigationRow(active) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder()
            .setCustomId('botinfo_general')
            .setLabel('Core')
            .setStyle(active === 'general' ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('botinfo_system')
            .setLabel('Health')
            .setStyle(active === 'system' ? ButtonStyle.Primary : ButtonStyle.Secondary),
        new ButtonBuilder()
            .setCustomId('botinfo_performance')
            .setLabel('Reach')
            .setStyle(active === 'performance' ? ButtonStyle.Primary : ButtonStyle.Secondary)
    );
}

module.exports = { buildGeneralInfo, buildSystemStats, buildPerformance };
