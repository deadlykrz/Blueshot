const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const { categories } = require('../utils/helpUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('lavalink')
        .setDescription('Manage Lavalink nodes')
        .addSubcommand(sub =>
            sub.setName('status')
                .setDescription('View Lavalink node status')
        )
        .addSubcommand(sub =>
            sub.setName('retry')
                .setDescription('Retry connecting to disconnected nodes')
        )
        .addSubcommand(sub =>
            sub.setName('add')
                .setDescription('Add a new Lavalink node')
        )
        .addSubcommand(sub =>
            sub.setName('remove')
                .setDescription('Remove a custom Lavalink node')
                .addStringOption(opt => opt.setName('name').setDescription('Name of the node to remove').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('switch')
                .setDescription('Switch all servers to a different Lavalink node')
                .addStringOption(opt => opt.setName('node').setDescription('Name of the node to switch to').setRequired(true))
        ),

    async execute(interaction, args) {
        const client = interaction.client;
        const db = require('../utils/database');

        // Developer Only Restriction
        if (!db.isDeveloper(interaction.user.id)) {
            return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> This command is restricted to **Bot Developers** only.', ephemeral: true });
        }

        const subcommand = interaction.options ? interaction.options.getSubcommand() : (args && args[0] ? args[0].toLowerCase() : 'status');

        if (subcommand === 'status') {
            const nodes = client.poru.nodes;
            const player = client.poru?.players.get(interaction.guildId);
            const globalPreferred = client.db.get('global', 'preferredNode', null);
            const activeNodeName = player?.node?.name || globalPreferred || null;

            const formatUptime = (ms) => {
                const seconds = Math.floor((ms / 1000) % 60);
                const minutes = Math.floor((ms / (1000 * 60)) % 60);
                const hours = Math.floor((ms / (1000 * 60 * 60)) % 24);
                const days = Math.floor(ms / (1000 * 60 * 60 * 24));

                const parts = [];
                if (days > 0) parts.push(`${days}d`);
                if (hours > 0) parts.push(`${hours}h`);
                if (minutes > 0) parts.push(`${minutes}m`);
                if (seconds > 0 || parts.length === 0) parts.push(`${seconds}s`);
                return parts.join(' ');
            };

            let nodeInfo = '';
            nodes.forEach(node => {
                const isActive = node.name === activeNodeName;
                const activeTag = isActive ? ' **`Active`**' : '**`Idle`**';
                const status = node.isConnected ? '<:TickYes:1562333941804040233> Connected' : '<:sym_crossCyan:1562333934954610749> Disconnected';
                const stats = node.stats || {};
                nodeInfo += `### Node: ${node.name}\n` +
                    `- **Status:** ${status}\n` +
                    `- **Players:** \`${stats.playingPlayers || 0}/${stats.players || 0}\`\n` +
                    `- **Uptime:** \`${formatUptime(stats.uptime || 0)}\`\n` +
                    `- **Memory:** \`${Math.floor((stats.memory?.used || 0) / 1024 / 1024)}MB / ${Math.floor((stats.memory?.reservable || 0) / 1024 / 1024)}MB\`\n` +
                    `- **Activity:** ${activeTag}\n\n`;
            });

            const con = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:Music:1562334109341327400> Lavalink Status`),
                new TextDisplayBuilder().setContent(nodeInfo || 'No nodes configured.')
            );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'retry') {
            const nodes = client.poru.nodes;
            const disconnectedNodes = Array.from(nodes.values()).filter(node => !node.isConnected);

            if (disconnectedNodes.length === 0) {
                const con = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> All Nodes Online`),
                    new TextDisplayBuilder().setContent(`All Lavalink nodes are currently connected and operational.`)
                );
                return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            const statusMsg = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <a:loader:1562334042517544980> Reconnecting Nodes`),
                new TextDisplayBuilder().setContent(`Attempting to reconnect \`${disconnectedNodes.length}\` offline node(s). This may take a moment...`)
            );

            await interaction.reply({ components: [statusMsg], flags: MessageFlags.IsComponentsV2 });

            let results = [];
            for (const node of disconnectedNodes) {
                let success = false;
                for (let i = 1; i <= 5; i++) {
                    try {
                        node.connect();
                        await new Promise(r => setTimeout(r, 2000));
                        if (node.isConnected) {
                            success = true;
                            break;
                        }
                    } catch (e) { }
                }
                results.push(`${node.name}: ${success ? '<:TickYes:1562333941804040233> Success' : '<:sym_crossCyan:1562333934954610749> Failed after 5 attempts'}`);
            }

            const finalCon = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <a:Cyan:1562333987836395571> Reconnection Results`),
                new TextDisplayBuilder().setContent(results.join('\n'))
            );

            return interaction.editReply({ components: [finalCon], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'add') {
            const { setNodeState } = require('../utils/nodeState');
            setNodeState(interaction.user.id, { guildId: interaction.guildId, channelId: interaction.channelId });

            const con = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## ➕ Add Lavalink Node`),
                new TextDisplayBuilder().setContent(
                    `Please copy and send the following format with your node details:\n\n` +
                    `node name : <name>\n` +
                    `\`\`\`js\n` +
                    `Host : <host>\n` +
                    `Port : <port>\n` +
                    `Password : "<password>"\n` +
                    `Secure : <true/false>\n` +
                    `\`\`\`\n\n` +
                    `*Example:*\n` +
                    `node name : Jirayu\n` +
                    `\`\`\`js\n` +
                    `Host : lavalink.jirayu.net\n` +
                    `Port : 13592\n` +
                    `Password : "youshallnotpass"\n` +
                    `Secure : false\n` +
                    `\`\`\`\n\n` +
                    `Type **cancel** to stop.`
                )
            );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'remove') {
            const nodeName = interaction.options ? interaction.options.getString('name') : args.slice(1).join(' ');
            if (!nodeName) return interaction.reply({ content: 'Please provide the name of the node to remove.', ephemeral: true });

            const customNodes = db.get('global', 'custom_nodes', []);
            const index = customNodes.findIndex(n => n.name.toLowerCase() === nodeName.toLowerCase());

            if (index === -1) {
                return interaction.reply({ content: `<:sym_crossCyan:1562333934954610749> Node \`${nodeName}\` not found in custom nodes list.`, ephemeral: true });
            }

            const exactName = customNodes[index].name;
            customNodes.splice(index, 1);
            await db.set('global', 'custom_nodes', customNodes);

            const targetNode = client.poru.nodes.get(exactName);
            if (targetNode) {
                // Clear zombie timeouts that cause unhandled rejections and ghost reconnections
                if (targetNode.reconnectAttempt) clearTimeout(targetNode.reconnectAttempt);
                targetNode.reconnectTries = 0;
                targetNode.attempt = 999;
            }

            try { await client.poru.removeNode(exactName); } catch(e) {}

            return interaction.reply({ content: `<:TickYes:1562333941804040233> Successfully removed node \`${exactName}\` from custom configuration and disconnected it.` });
        }

        if (subcommand === 'switch') {
            const targetNodeName = interaction.options ? interaction.options.getString('node') : args.slice(1).join(' ');
            const targetNode = client.poru.nodes.get(targetNodeName);

            if (!targetNode || !targetNode.isConnected) {
                return interaction.reply({ content: `<:sym_crossCyan:1562333934954610749> Node \`${targetNodeName}\` is not available or disconnected.`, ephemeral: true });
            }

            let movedCount = 0;
            const players = Array.from(client.poru.players.values());

            for (const p of players) {
                if (p.node.name !== targetNodeName) {
                    try {
                        await p.moveNode(targetNodeName);
                        movedCount++;
                    } catch (err) {
                        console.error(`[LAVALINK] Failed to switch node for player in guild ${p.guildId}:`, err.message);
                    }
                }
            }

            // Save preference so next time a player is created, it uses this node
            await db.set('global', 'preferredNode', targetNodeName);

            return interaction.reply({ content: `<:TickYes:1562333941804040233> Successfully routed **all servers** (${movedCount} active players moved) to node: **${targetNodeName}**` });
        }
    },
};
