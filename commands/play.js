const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    SectionBuilder,
    ThumbnailBuilder,
    SeparatorBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    PermissionFlagsBits,
    SeparatorSpacingSize
} = require("discord.js");
const { resolveSpotify, searchTracks } = require("../utils/spotify");
const config = require("../utils/config");

const formatTime = (ms) => {
    if (!ms || isNaN(ms) || ms < 0) return '0:00';
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    return h > 0
        ? `${h}:${(m % 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
        : `${m % 60}:${(s % 60).toString().padStart(2, '0')}`;
};

const cleanAuthorName = (author, maxLength = 25) => {
    if (!author) return 'Unknown Artist';
    const cleaned = author.replace(/\s*-\s*Topic\s*$/i, '').trim();
    return cleaned.length > maxLength ? cleaned.substring(0, maxLength) + '...' : cleaned;
};

const truncateTitle = (title, maxLength = 30) => {
    if (!title) return 'Unknown Title';
    if (title.length <= maxLength) return title;
    return title.substring(0, maxLength) + '...';
};

const deepClean = (obj) => {
    if (Array.isArray(obj)) return obj.map(deepClean);
    if (obj !== null && typeof obj === 'object') {
        const newObj = {};
        for (const key in obj) {
            if (key === 'accessory') {
                const acc = obj[key];
                if (!acc || (typeof acc === 'object' && Object.keys(acc).length === 0) || !acc.type) {
                    continue; // Drop the empty accessory entirely
                }
            }
            newObj[key] = deepClean(obj[key]);
        }
        return newObj;
    }
    return obj;
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName("play")
        .setDescription("Plays a song or playlist (Spotify supported)")
        .addStringOption(option =>
            option.setName("query")
                .setDescription("The song name or URL to play")
                .setRequired(true)
        ),

    async execute(interaction) {
        const query = (interaction.options.getString("query") || "").trim();
        if (!query) return; // Usage check should have caught this, but safety first
        const Premium = require('../utils/premium');
        const isGuildPremium = Premium.isPremiumGuild(interaction.guildId);
        const isUserPremium = Premium.isPremiumUser(interaction.user.id);
        const isOwner = interaction.client.db.isDeveloper ? interaction.client.db.isDeveloper(interaction.user.id) : (interaction.user.id === process.env.OWNER_ID);

        const guildSource = interaction.client.db.get('guild_sources', interaction.guildId, 'ytsearch');
        const userSource = interaction.client.db.get('user_sources', interaction.user.id, null);

        let player = interaction.client.poru.players.get(interaction.guild.id);
        let preferredSource = 'ytsearch';

        if (player && player.data && player.data.activeSource) {
            preferredSource = player.data.activeSource;
            if ((isUserPremium || isOwner) && userSource) {
                preferredSource = userSource;
                player.data.activeSource = preferredSource;
            }
        } else {
            if (isGuildPremium) preferredSource = guildSource;
            if ((isUserPremium || isOwner) && userSource) preferredSource = userSource;
        }
        const { channel } = interaction.member.voice;

        if (!interaction.member.voice.channel) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **You need to be in a voice channel first.**`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (!interaction.guild.members.me.permissionsIn(channel).has([PermissionFlagsBits.Connect, PermissionFlagsBits.Speak])) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **I don't have permissions to join or speak in your channel.**`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        await interaction.deferReply();

        if (!player) {
            let preferredNode = interaction.client.db.get('global', 'preferredNode', null);

            if (preferredNode) {
                const targetNode = interaction.client.poru.nodes.get(preferredNode);
                if (!targetNode || !targetNode.isConnected) {
                    preferredNode = null;
                }
            }

            const connectionOptions = {
                guildId: interaction.guild.id,
                voiceChannel: channel.id,
                textChannel: interaction.channel.id,
                deaf: true,
            };
            if (preferredNode) connectionOptions.nodeName = preferredNode;

            player = await interaction.client.poru.createConnection(connectionOptions);
            player.data = player.data || {};
            player.data.activeSource = preferredSource;

            if (preferredNode && player.node.name !== preferredNode) {
                try {
                    await player.moveNode(preferredNode);
                } catch (e) {
                    console.error('[PLAY] Failed to move player to preferred node:', e.message);
                }
            }
        }

        if (player.voiceChannel !== channel.id) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **I'm already playing music in another voice channel.**`)
            );
            return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        let tracks = [];
        let playlistName = null;
        let thumbnail = null;
        let backgroundTracks = [];

        // Spotify Handling
        if (query.includes('spotify.com')) {
            const res = await resolveSpotify(query);
            if (res) {
                if (res.type === 'playlist') playlistName = res.name;
                thumbnail = res.thumbnail;

                if (res.tracks.length > 0) {
                    const firstTrack = res.tracks[0];
                    let sourcePrefix = 'ytmsearch:';
                    if (preferredSource && preferredSource !== 'spotify' && preferredSource !== 'ytsearch') {
                        sourcePrefix = `${preferredSource}:`;
                    }
                    let resolved = await interaction.client.poru.resolve({
                        query: `${sourcePrefix}${firstTrack.name} ${firstTrack.artist}`,
                        requester: interaction.user
                    }, player.node);
                    
                    if ((!resolved || !resolved.tracks || resolved.tracks.length === 0) && sourcePrefix === 'ytmsearch:') {
                        resolved = await interaction.client.poru.resolve({
                            query: `ytsearch:${firstTrack.name} ${firstTrack.artist}`,
                            requester: interaction.user
                        }, player.node);
                    }
                    if (resolved.tracks && resolved.tracks.length > 0) {
                        const trackMatch = resolved.tracks[0];
                        trackMatch.info.title = firstTrack.name;
                        trackMatch.info.author = firstTrack.artist;
                        trackMatch.info.sourceName = 'spotify';
                        if (res.thumbnail) trackMatch.info.image = res.thumbnail;
                        tracks.push(trackMatch);
                    }
                    backgroundTracks = res.tracks.slice(1);
                }
            }

            // Fallback: If Spotify API failed to resolve any tracks, try Poru's direct resolution
            if (tracks.length === 0) {
                try {
                    const fallbackRes = await interaction.client.poru.resolve({ query: query, requester: interaction.user }, player.node);
                    const loadType = fallbackRes.loadType?.toUpperCase();
                    if (loadType === 'PLAYLIST_LOADED' || loadType === 'PLAYLIST') {
                        tracks = fallbackRes.tracks;
                        playlistName = fallbackRes.playlistInfo?.name || "Unknown Playlist";
                    } else if (fallbackRes.tracks && fallbackRes.tracks.length > 0) {
                        tracks = [fallbackRes.tracks[0]];
                    }
                } catch (e) {
                    // Silently ignore fallback failure and proceed to the tracks.length === 0 check below
                }
            }
        } else {
            let res;
            try {
                const isUrl = query.startsWith('http');
                if (isUrl) {
                    res = await interaction.client.poru.resolve({ query, requester: interaction.user }, player.node);
                } else {
                    let searchMeta = null;
                    let resolveQuery = query;

                    if (!query.match(/^(?:ytmsearch|ytsearch|scsearch):/)) {
                        if (!preferredSource || preferredSource === 'spotify') {
                            try {
                                const spotResults = await searchTracks(query, 1);
                                if (spotResults && spotResults.length > 0) {
                                    searchMeta = spotResults[0];
                                    resolveQuery = `ytmsearch:${searchMeta.name} ${searchMeta.artist}`;
                                } else {
                                    resolveQuery = `ytmsearch:${query}`;
                                }
                            } catch (e) {
                                resolveQuery = `ytmsearch:${query}`;
                            }
                        } else {
                            if (preferredSource === 'ytsearch') {
                                resolveQuery = `ytsearch:${query}`;
                            } else {
                                resolveQuery = `${preferredSource}:${query}`;
                            }
                        }
                    } else {
                        resolveQuery = query;
                    }

                    res = await interaction.client.poru.resolve({ query: resolveQuery, requester: interaction.user }, player.node);
                    
                    // FALLBACK: If ytmsearch fails or is blocked by the node, try standard ytsearch
                    if ((!res || !res.tracks || res.tracks.length === 0) && resolveQuery.startsWith('ytmsearch:')) {
                        const fallbackQuery = resolveQuery.replace('ytmsearch:', 'ytsearch:');
                        try {
                            const fallbackRes = await interaction.client.poru.resolve({ query: fallbackQuery, requester: interaction.user }, player.node);
                            if (fallbackRes && fallbackRes.tracks && fallbackRes.tracks.length > 0) {
                                res = fallbackRes;
                            }
                        } catch (e) {}
                    }

                    if (res && res.tracks && res.tracks.length > 0) {
                        if (searchMeta) {
                            res.tracks[0].info.title = searchMeta.name;
                            res.tracks[0].info.author = searchMeta.artist;
                            res.tracks[0].info.sourceName = 'spotify';
                            if (searchMeta.thumbnail) res.tracks[0].info.image = searchMeta.thumbnail;
                        } else if (!preferredSource || preferredSource === 'spotify') {
                            // Fallback metadata wash
                            const track = res.tracks[0];
                            let cleanTitle = track.info.title.replace(/[\|:].*/, '').replace(/\b(?:official|music video|video|audio|lyrical|lyrics?|videos?|songs?)\b/gi, '').replace(/\s+/g, ' ').trim();
                            if (!cleanTitle || cleanTitle.length < 2) cleanTitle = track.info.title;
                            try {
                                const spotResults = await searchTracks(`${cleanTitle} ${track.info.author.replace(/ - Topic/i, '')}`, 1);
                                if (spotResults && spotResults.length > 0) {
                                    const elite = spotResults[0];
                                    res.tracks[0].info.title = elite.name;
                                    res.tracks[0].info.author = elite.artist;
                                    res.tracks[0].info.sourceName = 'spotify';
                                    if (elite.thumbnail) res.tracks[0].info.image = elite.thumbnail;
                                }
                            } catch (e) { }
                        }
                    }
                }
            } catch (e) {
                console.error('[PLAY] Resolve Error:', e);
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Music Sync Failed**`),
                    new TextDisplayBuilder().setContent(`The music server is currently unstable or the track could not be resolved. I am attempting to switch nodes, please try again in a moment.`)
                );
                return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
            }

            if (!res || typeof res !== 'object') {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Invalid Response:** The music server returned an unexpected result.`)
                );
                return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
            }

            // Normalizing loadType for cross-version compatibility
            const loadType = res.loadType?.toUpperCase();
            if (loadType === 'PLAYLIST_LOADED' || loadType === 'PLAYLIST') {
                tracks = res.tracks;
                playlistName = res.playlistInfo?.name || "Unknown Playlist";
            } else if (res.tracks && res.tracks.length > 0) {
                tracks = [res.tracks[0]];
            }
        }

        const { EmbedBuilder } = require('discord.js');

        if (tracks.length === 0) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **No results found for your query.**`)
            );
            return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        // Purge pre-buffered autoplay tracks so the user's track plays next seamlessly
        for (let i = player.queue.length - 1; i >= 0; i--) {
            if (player.queue[i].isAutoplay) {
                player.queue.splice(i, 1);
            }
        }

        tracks.forEach(track => player.queue.add(track));

        const successContainer = new ContainerBuilder();
        let buttons = null;

        if (playlistName) {
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`**-# <:queue:1562334081730220093> PLAYLIST ADDED TO QUEUE**`),
                    new TextDisplayBuilder().setContent(
                        `## [${playlistName}](${query})\n`
                    )
                );
            if (thumbnail) section.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnail));
            successContainer.addSectionComponents(section);

            successContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
            successContainer.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Added by **${interaction.member.displayName}** ㅤㅤㅤㅤㅤㅤ Queue • ${player.queue.length + backgroundTracks.length} tracks`)
            );
        } else {
            const track = tracks[0];
            const position = player.queue.length;
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`-# **<:queue:1562334081730220093> TRACK ADDED TO QUEUE**`),
                    new TextDisplayBuilder().setContent(
                        `### [${truncateTitle(track.info.title, 35)}](${track.info.uri})\n` +
                        `-# **${cleanAuthorName(track.info.author)}**\n\n` +
                        ` Position: \`#${position}\``
                    )
                );
            const videoId = track.info.uri.match(/(?:youtu\.be\/|youtube\.com(?:\/embed\/|\/v\/|\/watch\?v=|\/watch\?.+&v=))([\w-]{11})/)?.[1];
            const rawThumb = track.info.image || track.info.artworkUrl || track.info.thumbnail || thumbnail;
            const trackThumb = (rawThumb && typeof rawThumb === 'string' && rawThumb.length > 10 && !rawThumb.includes('1x1.png')) ? rawThumb : (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);
            if (trackThumb) {
                section.setThumbnailAccessory(new ThumbnailBuilder().setURL(trackThumb));
            }
            successContainer.addSectionComponents(section);

            successContainer.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
            successContainer.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Added by **${interaction.member.displayName}** ㅤㅤㅤㅤㅤㅤ Queue • ${player.queue.length} tracks`)
            );

            if (position > 0) {
                buttons = new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId(`playnext_${track.info.identifier}`).setLabel('Play Next').setStyle(ButtonStyle.Secondary).setEmoji('<:forward_white:1562334145051492442>'),
                    new ButtonBuilder().setCustomId(`remove_${track.info.identifier}`).setLabel('Remove').setStyle(ButtonStyle.Secondary).setEmoji('<:uo_delete:1562334148830433414>')
                );
            }
        }

        const rawJSON = successContainer.toJSON ? successContainer.toJSON() : successContainer;
        const payloadJSON = deepClean(rawJSON);

        const components = [payloadJSON];
        if (buttons) {
            components.push(buttons.toJSON());
        }

        const msg = await interaction.editReply({ components, flags: MessageFlags.IsComponentsV2 });
        if (!player.isPlaying && !player.isPaused) await player.play();

        if (backgroundTracks.length > 0) {
            (async () => {
                for (const t of backgroundTracks) {
                    try {
                        let sourcePrefix = 'ytmsearch:';
                        if (preferredSource && preferredSource !== 'spotify' && preferredSource !== 'ytsearch') {
                            sourcePrefix = `${preferredSource}:`;
                        }
                        let resolved = await interaction.client.poru.resolve({
                            query: `${sourcePrefix}${t.name} ${t.artist}`,
                            requester: interaction.user
                        }, player.node);
                        
                        if ((!resolved || !resolved.tracks || resolved.tracks.length === 0) && sourcePrefix === 'ytmsearch:') {
                            resolved = await interaction.client.poru.resolve({
                                query: `ytsearch:${t.name} ${t.artist}`,
                                requester: interaction.user
                            }, player.node);
                        }
                        if (resolved.tracks && resolved.tracks.length > 0) {
                            const trackMatch = resolved.tracks[0];
                            trackMatch.info.title = t.name;
                            trackMatch.info.author = t.artist;
                            trackMatch.info.sourceName = 'spotify';
                            if (thumbnail) trackMatch.info.image = thumbnail;
                            player.queue.add(trackMatch);
                        }
                    } catch (e) { }
                    await new Promise(r => setTimeout(r, 200));
                }
                if (interaction.client.dashboardSync?.syncPlayer) {
                    interaction.client.dashboardSync.syncPlayer(player);
                }
            })();
        }

        if (tracks.length === 1 && player.queue.length > 0) {
            const collector = msg.createMessageComponentCollector({ filter: i => i.user.id === interaction.user.id, time: 30000 });
            collector.on('collect', async i => {
                await i.deferUpdate().catch(() => { });
                if (i.customId.startsWith('remove_')) {
                    const id = i.customId.split('_')[1];
                    const index = player.queue.findIndex(t => t.info.identifier === id);
                    if (index !== -1) {
                        player.queue.splice(index, 1);
                        await i.editReply({ components: [deepClean(new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> Removed from queue.`)).toJSON())] });
                    }
                } else if (i.customId.startsWith('playnext_')) {
                    const id = i.customId.split('_')[1];
                    const index = player.queue.findIndex(t => t.info.identifier === id);
                    if (index !== -1) {
                        const t = player.queue.splice(index, 1)[0];
                        player.queue.unshift(t);
                        await i.editReply({ components: [deepClean(new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> Moved to next in queue.`)).toJSON())] });
                    }
                }
            });

            collector.on('end', async () => {
                try {
                    const latestMsg = await interaction.channel.messages.fetch(msg.id).catch(() => null);
                    if (!latestMsg || !latestMsg.components.length) return;

                    const disabled = latestMsg.components.map(row => {
                        const json = row.toJSON();
                        json.components = json.components.map(c => ({ ...c, disabled: true }));
                        return json;
                    });

                    await interaction.editReply({ components: disabled }).catch(() => { });
                } catch (e) { }
            });
        }
    }
};
