const {
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    MessageFlags
} = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("reboot")
        .setDescription("Restart the bot (Bot Developer Only)"),

    async execute(interaction) {
        const db = require('../utils/database');
        const isOwner = db.isDeveloper(interaction.user.id);
        
        if (!isOwner) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> This command is restricted to the **Bot Developer**.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const playerManager = interaction.client.poru;
        const playingCount = playerManager ? [...playerManager.players.values()].filter(p => p.isPlaying).length : 0;

        const confirmMessage = playingCount === 0
            ? `<:info:1562333958090399816> **The bot is not playing anywhere.**\n<:info:1562333958090399816> **Are you sure you want to restart?**`
            : `<:antinuke:1562333994652278855> **The bot is currently active in \`${playingCount}\` servers.**\n<:info:1562333958090399816> **Are you sure you want to restart?**`;

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("confirm_reboot")
                .setEmoji("<:TickYes:1562333941804040233>")
                .setStyle(ButtonStyle.Secondary),
            new ButtonBuilder()
                .setCustomId("cancel_reboot")
                .setEmoji("<:sym_crossCyan:1562333934954610749>")
                .setStyle(ButtonStyle.Secondary)
        );

        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(confirmMessage))
            .addSeparatorComponents(new SeparatorBuilder())
            .addActionRowComponents(row);

        const msg = await interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            fetchReply: true
        });

        const collector = msg.createMessageComponentCollector({
            filter: (i) => i.user.id === interaction.user.id,
            time: 30000,
        });

        collector.on("collect", async (i) => {
            await i.deferUpdate().catch(() => { });

            if (i.customId === "confirm_reboot") {
                const startTime = Date.now();
                const reloadingMsg = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:cyanbadge:1562333938507186237> **Initializing Hot-Reload Sequence...**`));

                await interaction.editReply({ components: [reloadingMsg], flags: MessageFlags.IsComponentsV2 });

                try {
                    const fs = require('fs');
                    const path = require('path');

                    // 1. Clear Module Cache (Commands, Events, Utils)
                    const absolutePaths = {
                        commands: path.resolve(__dirname, '../commands'),
                        events: path.resolve(__dirname, '../events'),
                        utils: path.resolve(__dirname, '../utils')
                    };

                    Object.keys(require.cache).forEach(key => {
                        const isCommand = key.includes(absolutePaths.commands);
                        const isEvent = key.includes(absolutePaths.events);
                        const isUtil = key.includes(absolutePaths.utils);
                        
                        // We skip clearing database.js to prevent "Cannot overwrite model" errors
                        // and to maintain the singleton connection state.
                        const isDatabase = key.includes('database.js');

                        if ((isCommand || isEvent || isUtil) && !isDatabase) {
                            delete require.cache[key];
                        }
                    });

                    // 2. Reload Commands
                    interaction.client.commands.clear();
                    const commandFiles = fs.readdirSync(absolutePaths.commands).filter(file => file.endsWith('.js'));
                    const loadErrors = [];
                    for (const file of commandFiles) {
                        const filePath = path.join(absolutePaths.commands, file);
                        try {
                            const command = require(filePath);
                            if ('data' in command && 'execute' in command) {
                                interaction.client.commands.set(command.data.name, command);
                            }
                        } catch (e) {
                            console.error(`[REBOOT] Failed to reload command ${file}:`, e);
                            loadErrors.push(`${file}: ${e.message}`);
                        }
                    }

                    // 3. Reload Events
                    const clearedEvents = new Set();
                    const eventFiles = fs.readdirSync(absolutePaths.events).filter(file => file.endsWith('.js'));
                    for (const file of eventFiles) {
                        const filePath = path.join(absolutePaths.events, file);
                        const event = require(filePath);
                        
                        if (event.name && !clearedEvents.has(event.name)) {
                            interaction.client.removeAllListeners(event.name);
                            clearedEvents.add(event.name);
                        }
                        
                        if (event.once) {
                            interaction.client.once(event.name, (...args) => event.execute(...args));
                        } else {
                            interaction.client.on(event.name, (...args) => event.execute(...args));
                        }
                    }

                    const duration = Date.now() - startTime;
                    const errorNotice = loadErrors.length > 0 ? `\n\n⚠️ **Errors during reload:**\n\`\`\`js\n${loadErrors.join('\n').slice(0, 1000)}\n\`\`\`` : '';
                    const success = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> Hot-Reload Complete`),
                            new TextDisplayBuilder().setContent(`**System refreshed in \`${duration}ms\`.**\n` +
                                `> **Commands:** \`${interaction.client.commands.size}\` reloaded\n` +
                                `> **Events:** \`${eventFiles.length}\` re-synchronized\n` +
                                `> **Active Sessions:** \`${playingCount}\` preserved\n\n` +
                                `*Uptime and voice connections remain undisturbed.*${errorNotice}`)
                        );

                    await interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
                    collector.stop();

                } catch (error) {
                    console.error("Hot-Reload Error:", error);
                    const fail = new ContainerBuilder()
                        .addTextDisplayComponents(
                            new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> Hot-Reload Failed`),
                            new TextDisplayBuilder().setContent(`\`\`\`js\n${error.message}\n\`\`\``)
                        );
                    await interaction.editReply({ components: [fail], flags: MessageFlags.IsComponentsV2 });
                }
            } else {
                const cancelled = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Operation cancelled.**`));
                await interaction.editReply({ components: [cancelled], flags: MessageFlags.IsComponentsV2 });
                collector.stop();
            }
        });
    },
};
