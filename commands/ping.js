const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const { performance } = require('perf_hooks');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ping')
        .setDescription('Replies with detailed bot latency'),

    async execute(interaction) {
        // Core Latency
        const wsPing = interaction.client.ws.ping;
        const responsePing = Date.now() - interaction.createdTimestamp;

        // Infrastructure Latency
        const dbStart = performance.now();
        db.get('prefixes', interaction.guildId);
        const dbPing = (performance.now() - dbStart).toFixed(3);

        const player = interaction.client.poru?.players.get(interaction.guildId);
        let lavaPing = player?.node?.ws?.ping || interaction.client.poru?.nodes[0]?.ws?.ping || 0;
        if (typeof lavaPing !== 'number') lavaPing = 0;
        const activeNodeName = player?.node?.name || interaction.client.poru?.nodes[0]?.name || "Unknown";

        const pingContent = `\`\`\`ansi
\x1b[1;33m•   Core Latency    ::\x1b[0m
\x1b[1;37m  L   Websocket       :   \x1b[1;37m${wsPing}ms\x1b[0m
\x1b[1;37m  L   Response        :   \x1b[1;37m${responsePing}ms\x1b[0m
\x1b[1;33m•   Infrastructure  ::\x1b[0m
\x1b[1;37m  L   Database        :   \x1b[1;37m${dbPing}ms\x1b[0m
\x1b[1;37m  L   Lavalink        :   \x1b[1;37m${lavaPing}ms\x1b[0m \x1b[1;30m(${activeNodeName})\x1b[0m
\`\`\``;

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## The Blueshot's Latency`),
                new TextDisplayBuilder().setContent(`-# Requested by ${interaction.user.username} · <t:${Math.floor(Date.now() / 1000)}:R>`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(pingContent)
            );

        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
        });
    },
};
