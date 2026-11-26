const {
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    MessageFlags
} = require('discord.js');
const config = require('../utils/config');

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
        .setName("search")
        .setDescription("Search for music on YouTube")
        .addStringOption(option =>
            option.setName("query")
                .setDescription("The song to search for")
                .setRequired(true)
        ),

    async execute(interaction) {
        const query = (interaction.options.getString("query") || "").trim();
        if (!query) return;
        await interaction.deferReply();

        let res;
        try {
            res = await interaction.client.poru.resolve({ query: `ytsearch:${query}`, requester: interaction.user });
        } catch (e) {
            console.error('[SEARCH] Resolve Error:', e);
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Search Failed**`),
                new TextDisplayBuilder().setContent(`The music server encountered an error while searching. Please try again later.`)
            );
            return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
        const tracks = res?.tracks || [];
        let page = 0;
        const multiple = 5;

        if (tracks.length === 0) {
            const noRes = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **No results found for \`${query}\`**`));
            return interaction.editReply({ components: [noRes], flags: MessageFlags.IsComponentsV2 });
        }

        const generateContainer = (p) => {
            const container = new ContainerBuilder();
            const start = p * multiple;
            const currentBatch = tracks.slice(start, start + multiple);
            const totalPages = Math.ceil(tracks.length / multiple);

            const headerRow = new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('search_close').setLabel("Close").setStyle(ButtonStyle.Danger));
            container.addActionRowComponents(headerRow);
            container.addSeparatorComponents(new SeparatorBuilder());

            currentBatch.forEach((track, i) => {
                const index = start + i + 1;
                const duration = formatTime(track.info.length || 0);
                const trackTitle = (track.info.title || 'Unknown Title').substring(0, 100);
                const authorName = (track.info.author || 'Unknown Artist').replace(/\s*-\s*Topic\s*$/i, '').trim();

                const section = new SectionBuilder();
                section.addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`**${index}.** ${trackTitle}`),
                    new TextDisplayBuilder().setContent(`-# ${authorName} • ${duration}`)
                );

                const addButton = new ButtonBuilder().setCustomId(`add_track_${index - 1}`).setEmoji('➕').setStyle(ButtonStyle.Secondary);
                section.setButtonAccessory(addButton);
                container.addSectionComponents(section);
            });

            container.addSeparatorComponents(new SeparatorBuilder());
            container.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Page ${p + 1}/${totalPages} | Search results for: ${query.substring(0, 30)}...`));

            return container;
        };

        const generateButtons = (p) => {
            const totalPages = Math.ceil(tracks.length / multiple);
            return new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('search_prev').setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(p === 0),
                new ButtonBuilder().setCustomId('search_next').setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(p === totalPages - 1),
                new ButtonBuilder().setCustomId('add_all').setLabel('Queue All').setStyle(ButtonStyle.Secondary).setDisabled(tracks.length === 0)
            );
        };

        const responseMsg = await interaction.editReply({
            components: [generateContainer(page), generateButtons(page)],
            flags: MessageFlags.IsComponentsV2
        });

        const collector = responseMsg.createMessageComponentCollector({ filter: (i) => i.user.id === interaction.user.id, time: config.SEARCH_TIMEOUT });

        collector.on('collect', async (i) => {
            if (i.customId === 'search_close') { collector.stop(); return interaction.deleteReply().catch(() => { }); }

            if (i.customId === 'search_prev') { page = Math.max(0, page - 1); }
            else if (i.customId === 'search_next') { page = Math.min(Math.ceil(tracks.length / multiple) - 1, page + 1); }
            else if (i.customId.startsWith('add_track_')) {
                const index = parseInt(i.customId.split('_')[2]);
                const track = tracks[index];
                if (track) {
                    let player = interaction.client.poru.players.get(interaction.guild.id);
                    if (!player) {
                        const member = interaction.member;
                        if (!member.voice.channel) return i.reply({ content: "You need to be in a voice channel!", flags: MessageFlags.Ephemeral });
                        let preferredNode = interaction.client.db.get('global', 'preferredNode', null);
                        if (preferredNode) {
                            const targetNode = interaction.client.poru.nodes.get(preferredNode);
                            if (!targetNode || !targetNode.isConnected) preferredNode = null;
                        }
                        const connectionOptions = {
                            guildId: interaction.guild.id,
                            voiceChannel: member.voice.channel.id,
                            textChannel: interaction.channel.id,
                            deaf: true,
                        };
                        if (preferredNode) connectionOptions.nodeName = preferredNode;
                        player = await interaction.client.poru.createConnection(connectionOptions);
                    }
                    player.queue.add(track);
                    const successSection = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> Added [${track.info.title}](${track.info.uri}) to queue.`));
                    const trackThumb = track.info.image || track.info.artworkUrl || track.info.thumbnail;
                    if (trackThumb) successSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(trackThumb));
                    await i.reply({ components: [new ContainerBuilder().addSectionComponents(successSection)], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                    if (!player.isPlaying && !player.isPaused) await player.play();
                    return;
                }
            } else if (i.customId === 'add_all') {
                let player = interaction.client.poru.players.get(interaction.guild.id);
                if (!player) {
                    const member = interaction.member;
                    if (!member.voice.channel) return i.reply({ content: "You need to be in a voice channel!", flags: MessageFlags.Ephemeral });
                    let preferredNode = interaction.client.db.get('global', 'preferredNode', null);
                    if (preferredNode) {
                        const targetNode = interaction.client.poru.nodes.get(preferredNode);
                        if (!targetNode || !targetNode.isConnected) preferredNode = null;
                    }
                    const connectionOptions = {
                        guildId: interaction.guild.id,
                        voiceChannel: member.voice.channel.id,
                        textChannel: interaction.channel.id,
                        deaf: true,
                    };
                    if (preferredNode) connectionOptions.nodeName = preferredNode;
                    player = await interaction.client.poru.createConnection(connectionOptions);
                }
                tracks.forEach(t => player.queue.add(t));
                const successSection = new SectionBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> Added all ${tracks.length} search results to queue.`));
                await i.reply({ components: [new ContainerBuilder().addSectionComponents(successSection)], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
                if (!player.isPlaying && !player.isPaused) await player.play();
                return;
            }

            await i.update({ components: [generateContainer(page), generateButtons(page)], flags: MessageFlags.IsComponentsV2 });
        });

        collector.on('end', () => {
            interaction.editReply({ components: [generateContainer(page)] }).catch(() => { });
        });
    },
};
