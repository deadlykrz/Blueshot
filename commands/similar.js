const {
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SectionBuilder,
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
        .setName("similar")
        .setDescription("Show similar tracks to the currently playing song"),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);
        if (!player || !player.currentTrack) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Play a song first to see similar tracks.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        await interaction.deferReply();
        if (interaction.deferred && !interaction.replied) {
            await interaction.editReply({
                components: [new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:cyanbadge:1562333938507186237> **Thinking...**`))],
                flags: MessageFlags.IsComponentsV2
            });
        }

        const query = `${player.currentTrack.info.author} similar songs`;
        let res;
        try {
            res = await interaction.client.poru.resolve({ query, source: 'ytsearch', requester: interaction.user });
        } catch (e) {
            console.error('[SIMILAR] Resolve Error:', e);
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Failed to Fetch Similar Tracks**`),
                new TextDisplayBuilder().setContent(`The music server is currently unavailable. Please try again in a few seconds.`)
            );
            return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
        const tracks = res?.tracks || [];
        let page = 0;
        const multiple = 5;
        const totalPages = Math.ceil(tracks.length / multiple);

        if (tracks.length === 0) {
            const noRes = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Could not find any similar tracks.**`));
            return interaction.editReply({ components: [noRes], flags: MessageFlags.IsComponentsV2 });
        }

        const generateContainer = (p) => {
            const container = new ContainerBuilder();
            const start = p * multiple;
            const currentBatch = tracks.slice(start, start + multiple);

            const headerRow = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('sim_close').setLabel("Close").setStyle(ButtonStyle.Danger));
            container.addActionRowComponents(headerRow);
            container.addSeparatorComponents(new SeparatorBuilder());

            currentBatch.forEach((track, i) => {
                if (!track || !track.info) return;
                const index = start + i + 1;
                const duration = formatTime(track.info.length || 0);
                const trackTitle = (track.info.title || 'Unknown Title').substring(0, 80);
                const authorName = (track.info.author || 'Unknown Artist').replace(/\s*-\s*Topic\s*$/i, '').trim();

                const section = new SectionBuilder();
                section.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`**${index}.** ${trackTitle}`),
                    new TextDisplayBuilder().setContent(`-# ${authorName} • ${duration}`)
                );

                const addButton = new ButtonBuilder().setCustomId(`add_sim_${index - 1}`).setEmoji('<a:PLUS_PLUSBurst:1562334160025292884>').setStyle(ButtonStyle.Secondary);
                section.setButtonAccessory(addButton);
                container.addSectionComponents(section);
            });

            container.addSeparatorComponents(new SeparatorBuilder());
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Page ${p + 1}/${totalPages} | Similar tracks to ${player.currentTrack.info.title.substring(0, 20)}...`));

            return container;
        };

        const generateButtons = (p) => {
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('sim_prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(p === 0),
                new ButtonBuilder().setCustomId('sim_next').setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(p === totalPages - 1),
                new ButtonBuilder().setCustomId('sim_add_all').setLabel('Queue All').setStyle(ButtonStyle.Secondary).setDisabled(tracks.length === 0)
            );
        };

        const responseMsg = await interaction.editReply({
            components: [generateContainer(page), generateButtons(page)],
            flags: MessageFlags.IsComponentsV2
        });

        const msgObj = interaction.fetchReply ? await interaction.fetchReply() : responseMsg;
        if (!msgObj || typeof msgObj.createMessageComponentCollector !== 'function') return;

        const collector = msgObj.createMessageComponentCollector({ filter: (i) => i.user.id === interaction.user.id, time: 300000 });

        collector.on('collect', async (i) => {
            if (i.user.id !== interaction.user.id) return;
            await i.deferUpdate().catch(() => { });

            if (i.customId === 'sim_close') { collector.stop(); return interaction.deleteReply().catch(() => { }); }

            if (i.customId === 'sim_prev') { page = Math.max(0, page - 1); }
            else if (i.customId === 'sim_next') { page = Math.min(totalPages - 1, page + 1); }
            else if (i.customId.startsWith('add_sim_')) {
                const index = parseInt(i.customId.split('_')[2]);
                const track = tracks[index];
                if (track) {
                    player.queue.add(track);
                    const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> Added [${track.info.title}](${track.info.uri}) to queue.`));
                    await i.followUp({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    if (!player.isPlaying && !player.isPaused) await player.play();
                    return;
                }
            } else if (i.customId === 'sim_add_all') {
                tracks.forEach(t => player.queue.add(t));
                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> Added all ${tracks.length} similar tracks to queue.`));
                await i.followUp({ components: [success], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                if (!player.isPlaying && !player.isPaused) await player.play();
                return;
            }

            await interaction.editReply({ components: [generateContainer(page), generateButtons(page)], flags: MessageFlags.IsComponentsV2 });
        });

        collector.on('end', () => {
            interaction.editReply({ components: [generateContainer(page)] }).catch(() => { });
        });
    },
};
