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

const formatTime = (ms) => {
    if (!ms || isNaN(ms) || ms < 0) return '0:00';
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    return h > 0
        ? `${h}:${(m % 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
        : `${m % 60}:${(s % 60).toString().padStart(2, '0')}`;
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('queue')
        .setDescription('Show the server music queue'),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);

        if (!player || !player.currentTrack) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Play a song first.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const queue = player.queue;
        const current = player.currentTrack;
        const multiple = 10;
        const totalPages = Math.ceil(queue.length / multiple) || 1;
        let page = 0;

        const generateContainer = (p) => {
            const start = p * multiple;
            const queueList = queue.slice(start, start + multiple);

            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:info:1562333958090399816> **Music Queue**`))
                .addSeparatorComponents(new SeparatorBuilder());

            // Now Playing as index 0 (Only on first page)
            if (p === 0 && current.info) {
                const title = current.info.title || "Unknown Title";
                const uri = current.info.uri || "#";
                const length = current.info.length || 0;
                
                container.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`**\`0\`** **| [${title.substring(0, 45)}${title.length > 45 ? '...' : ''}](${uri}) - \`${formatTime(length)}\`**`)
                ).addSeparatorComponents(new SeparatorBuilder());
            }

            // Other queue tracks
            if (queueList.length > 0) {
                const listText = queueList.map((track, i) => {
                    if (!track || !track.info) return null;
                    const idx = start + i + 1;
                    const title = track.info.title || "Unknown Title";
                    const uri = track.info.uri || "#";
                    const length = track.info.length || 0;
                    
                    return `**\`${idx}\`** **| [${title.substring(0, 45)}${title.length > 45 ? '...' : ''}](${uri}) - \`${formatTime(length)}\`**`;
                }).filter(t => t !== null).join('\n');
                
                if (listText) container.addTextDisplayComponents(new TextDisplayBuilder().setContent(listText));
            } else if (p > 0) {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`*End of queue*`));
            } else if (p === 0) {
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`*No upcoming tracks*`));
            }

            if (totalPages > 1) {
                container.addSeparatorComponents(new SeparatorBuilder());
                container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Page ${p + 1}/${totalPages} | ${queue.length} songs in queue`));
            }

            return container;
        };

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
            new ButtonBuilder().setCustomId('next').setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(page === totalPages - 1),
            new ButtonBuilder().setCustomId('close').setLabel('Close').setStyle(ButtonStyle.Danger)
        );

        const responseMsg = await interaction.reply({
            components: [generateContainer(page), buttons],
            flags: MessageFlags.IsComponentsV2,
            fetchReply: true
        });

        const msgObj = interaction.fetchReply ? await interaction.fetchReply() : responseMsg;
        if (!msgObj) return;

        const collector = msgObj.createMessageComponentCollector({
            filter: (i) => i.user.id === interaction.user.id,
            time: 60000,
        });

        collector.on('collect', async (i) => {
            if (i.user.id !== interaction.user.id) return;
            await i.deferUpdate().catch(() => { });
            if (i.customId === 'close') {
                collector.stop();
                return await interaction.deleteReply().catch(() => { });
            }

            if (i.customId === 'prev') page = Math.max(0, page - 1);
            if (i.customId === 'next') page = Math.min(totalPages - 1, page + 1);

            const newButtons = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(page === 0),
                new ButtonBuilder().setCustomId('next').setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(page === totalPages - 1),
                new ButtonBuilder().setCustomId('close').setLabel('Close').setStyle(ButtonStyle.Danger)
            );

            await interaction.editReply({
                components: [generateContainer(page), newButtons],
                flags: MessageFlags.IsComponentsV2
            });
        });

        collector.on('end', () => {
            interaction.editReply({ components: [generateContainer(page)] }).catch(() => { });
        });
    },
};
