const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    MessageFlags,
} = require('discord.js');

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
        .setName("history")
        .setDescription("Show the recently played songs (Music module)"),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);
        if (!player) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **No music player found for this server.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const history = (player.data && player.data.history) ? player.data.history : [];
        if (history.length === 0) {
            const empty = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:info:1562333958090399816> **No songs in history yet.**`));
            return interaction.reply({ components: [empty], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        let page = 0;
        const multiple = 5;
        const totalPages = Math.ceil(history.length / multiple);

        const generateContainer = (p) => {
            const container = new ContainerBuilder();
            const start = p * multiple;
            const currentBatch = history.slice(start, start + multiple);

            let content = "";
            currentBatch.forEach((track, i) => {
                if (!track || !track.info) return;
                
                const index = start + i + 1;
                const title = track.info.title || "Unknown Title";
                const duration = formatTime(track.info.length || 0);
                const authorName = (track.info.author || 'Unknown Artist').replace(/\s*-\s*Topic\s*$/i, '').trim();
                const uri = track.info.uri || "#";
                
                content += `**${index}.** [${title.substring(0, 40)}${title.length > 40 ? '...' : ''}](${uri})\n> -# ${authorName} • ${duration}\n\n`;
            });

            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:info:1562333958090399816> **Playback History**\n\n${content || "*No valid tracks found in this page.*"}`));
            container.addSeparatorComponents(new SeparatorBuilder());
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Page ${p + 1}/${totalPages} | Session History`));

            return container;
        };

        const generateButtons = (p) => {
            const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('hist_prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(p === 0),
                new ButtonBuilder().setCustomId('hist_next').setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(p === totalPages - 1),
                new ButtonBuilder().setCustomId('hist_close').setLabel("Close").setStyle(ButtonStyle.Danger)
            );
        };

        const responseMsg = await interaction.reply({
            components: [generateContainer(page), generateButtons(page)],
            flags: MessageFlags.IsComponentsV2,
            fetchReply: true
        });

        const msgObj = interaction.fetchReply ? await interaction.fetchReply() : responseMsg;
        if (!msgObj) return;

        const collector = msgObj.createMessageComponentCollector({ filter: (i) => i.user.id === interaction.user.id, time: 300000 });

        collector.on('collect', async (i) => {
            if (i.user.id !== interaction.user.id) return;
            await i.deferUpdate().catch(() => { });
            if (i.customId === 'hist_close') { collector.stop(); return interaction.deleteReply().catch(() => { }); }

            if (i.customId === 'hist_prev') { page = Math.max(0, page - 1); }
            else if (i.customId === 'hist_next') { page = Math.min(totalPages - 1, page + 1); }
            
            await interaction.editReply({ components: [generateContainer(page), generateButtons(page)], flags: MessageFlags.IsComponentsV2 });
        });

        collector.on('end', () => {
            interaction.editReply({ components: [generateContainer(page)] }).catch(() => { });
        });
    },
};
