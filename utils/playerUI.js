const {
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    SectionBuilder,
    ThumbnailBuilder,
} = require('discord.js');

function formatTime(ms) {
    if (!ms || isNaN(ms) || ms < 0) return '0:00';
    const s = Math.floor(ms / 1000);
    const m = Math.floor(s / 60);
    const h = Math.floor(m / 60);
    return h > 0
        ? `${h}:${(m % 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
        : `${m % 60}:${(s % 60).toString().padStart(2, '0')}`;
}

function cleanTitle(title, author = null) {
    if (!title) return '';
    let clean = title;

    // 1. Light bracket removal (only if it contains junk keywords)
    const bracketRegex = /[\(\[][^\)\]]*(official|music video|lyric|audio|remaster|live|visualizer|mv|performance|title|song)[^\)\]]*[\)\]]/gi;
    clean = clean.replace(bracketRegex, '');

    // 2. Remove "Artist - " from the beginning
    if (author) {
        const cleanAuthor = author.replace(/\s*-\s*Topic\s*$/i, '').trim();
        const parts = clean.split(/\s*-\s*/);
        if (parts.length > 1 && parts[0].toLowerCase().includes(cleanAuthor.toLowerCase())) {
            clean = parts.slice(1).join(' - ');
        }
    }

    // 3. Remove lingering standalone junk tags
    clean = clean.replace(/\b(?:official(?: music)? video|official audio|lyric video|official lyric video|official song|title track|full video|song|title)\b/gi, '');

    // 4. Final cleanup
    clean = clean.replace(/\s+/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').trim();

    return clean ? (clean.charAt(0).toUpperCase() + clean.slice(1)) : title;
}

function generateProgressBar(current, total, length = 20) {
    if (!total || isNaN(total) || total <= 0) return "─".repeat(length);
    const percentage = Math.min(Math.max(current / total, 0), 1);
    const progressPos = Math.floor(length * percentage);
    const bar = "─".repeat(Math.max(0, progressPos)) + "○" + "─".repeat(Math.max(0, length - progressPos));
    return bar;
}

async function buildPlayerPayload(player, isPaused = null) {
    const track = player.currentTrack;
    if (!track) return null;

    const isStream = track.info.isStream;
    const paused = isPaused !== null ? isPaused : player.isPaused;
    const durationCount = track.info.length || 0;
    const durationLabel = isStream ? 'LIVE' : formatTime(durationCount);
    const position = player.position || 0;
    const positionLabel = formatTime(position);

    const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SeparatorBuilder, SeparatorSpacingSize, StringSelectMenuBuilder } = require('discord.js');

    // Extract Thumbnail
    const videoId = track.info.uri.match(/(?:youtu\.be\/|youtube\.com(?:\/embed\/|\/v\/|\/watch\?v=|\/watch\?.+&v=))([\w-]{11})/)?.[1];
    const rawThumb = track.info.image || track.info.artworkUrl || track.info.thumbnail;
    let thumbnailUrl = (rawThumb && typeof rawThumb === 'string' && rawThumb.length > 10 && !rawThumb.includes('1x1.png')) ? rawThumb : (videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null);

    // Metadata
    const isSpotify = track.info.sourceName === 'spotify' || (track.info.uri && track.info.uri.includes('spotify.com'));
    let displayTitle = isSpotify ? track.info.title : cleanTitle(track.info.title, track.info.author);
    if (displayTitle.length > 40) displayTitle = displayTitle.substring(0, 37) + '...';
    let authorName = track.info.author ? (isSpotify ? track.info.author : track.info.author.replace(/\s*-\s*Topic\s*$/i, '').trim()) : 'Unknown';
    let albumName = track.info.albumName || track.info.album || (track.info.pluginInfo ? track.info.pluginInfo.albumName : null);

    let sourceNameRaw = track.info.sourceName || 'Unknown';
    if (sourceNameRaw === 'youtube' && player.data && player.data.activeSource === 'ytmsearch') {
        sourceNameRaw = 'ytmusic';
    }
    
    let sourceNameFormatted = sourceNameRaw.charAt(0).toUpperCase() + sourceNameRaw.slice(1);
    if (sourceNameRaw === 'youtube') sourceNameFormatted = '<:youtube:1562334001413234738> YouTube';
    else if (sourceNameRaw === 'soundcloud') sourceNameFormatted = '<:soundcloud:1562334008191230012> SoundCloud';
    else if (sourceNameRaw === 'spotify') sourceNameFormatted = '<:spotify:1562334012012236980> Spotify';
    else if (sourceNameRaw === 'ytmusic') sourceNameFormatted = '<:YoutubeMusic:1562334004529602562> YouTube Music';
    else sourceNameFormatted = `<:YoutubeMusic:1562334004529602562> ${sourceNameFormatted}`;

    // Build the Main Section
    const mainSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`-# ♬ NOW PLAYING`),
            new TextDisplayBuilder().setContent(`### **${displayTitle}**\n-# ${authorName} • ${sourceNameFormatted}`)
        );

    if (thumbnailUrl) {
        mainSection.setThumbnailAccessory(new ThumbnailBuilder().setURL(thumbnailUrl));
    }

    // Fetch Requester Nickname Dynamically
    const req = track.info.requester;
    let reqName = 'Unknown';
    if (req) {
        const reqId = req.id || (typeof req === 'string' && req.match(/^\d+$/) ? req : null);
        if (reqId) {
            const client = player.poru?.client;
            const guild = client?.guilds.cache.get(player.guildId);
            let member = guild?.members.cache.get(reqId);
            if (!member && guild) {
                member = await guild.members.fetch(reqId).catch(() => null);
            }
            reqName = member?.displayName || req.username || req.tag || `<@${reqId}>`;
        } else {
            reqName = req.username || req.tag || req;
        }
    }

    const filterEmojis = require('./filterEmojis');

    const filterOptions = [
        { label: 'Reset Filters', value: 'filter_reset', description: 'Clear all active music filters', emoji: filterEmojis.reset },
        { label: 'Bassboost', value: 'filter_bassboost', description: 'Enhance the bass', emoji: filterEmojis.bassboost },
        { label: 'Nightcore', value: 'filter_nightcore', description: 'Faster and higher pitch', emoji: filterEmojis.nightcore },
        { label: 'Vaporwave', value: 'filter_vaporwave', description: 'Slow and chilled vibe', emoji: filterEmojis.vaporwave },
        { label: '8D Audio', value: 'filter_8d', description: 'Immersive rotating sound', emoji: filterEmojis['8d'] },
        { label: 'Soft', value: 'filter_soft', description: 'Gentle and smooth audio', emoji: filterEmojis.soft },
        { label: 'Pop', value: 'filter_pop', description: 'Optimized for pop music', emoji: filterEmojis.pop }
    ];

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('music_filter_select')
        .setPlaceholder('Select An Audio Filter.')
        .addOptions(filterOptions);

    const container = new ContainerBuilder()
        .addSectionComponents(mainSection)
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(new ActionRowBuilder().addComponents(selectMenu))
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('music_loop').setStyle(ButtonStyle.Secondary).setEmoji(filterEmojis.controls.loop),
                new ButtonBuilder().setCustomId('music_toggle_pause').setStyle(ButtonStyle.Secondary).setEmoji(paused ? filterEmojis.controls.play : filterEmojis.controls.pause),
                new ButtonBuilder().setCustomId('music_skip').setStyle(ButtonStyle.Secondary).setEmoji(filterEmojis.controls.skip),
                new ButtonBuilder().setCustomId('music_stop').setStyle(ButtonStyle.Secondary).setEmoji(filterEmojis.controls.stop),
                new ButtonBuilder().setCustomId('music_like').setStyle(ButtonStyle.Secondary).setEmoji(filterEmojis.controls.like)
            )
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`-# Requested by: **${reqName}**`)
        );

    if (track.info.accentColor) {
        if (!container.setAccentColor) {
            container.setAccentColor = function (color) {
                this.data = this.data || {};
                this.data.accent_color = color;
                return this;
            };
        }
        container.setAccentColor(track.info.accentColor);
    }

    // deepClean directly within the builder to ensure flawless delivery
    const deepClean = (obj) => {
        if (Array.isArray(obj)) return obj.map(deepClean);
        if (obj !== null && typeof obj === 'object') {
            const newObj = {};
            for (const key in obj) {
                if (key === 'accessory') {
                    const acc = obj[key];
                    if (!acc || (typeof acc === 'object' && Object.keys(acc).length === 0) || !acc.type) continue;
                }
                newObj[key] = deepClean(obj[key]);
            }
            return newObj;
        }
        return obj;
    };

    const rawJSON = container.toJSON ? container.toJSON() : container;
    const payloadJSON = deepClean(rawJSON);

    return { components: [payloadJSON], flags: MessageFlags.IsComponentsV2, allowed_mentions: { parse: [] } };
}

function buildNowPlayingContainer(player, isPausedOverride = null) {
    const track = player.currentTrack;
    if (!track) return null;

    const isPaused = isPausedOverride !== null ? isPausedOverride : player.isPaused;
    const durationLabel = track.info.isStream ? 'LIVE' : formatTime(track.info.length || 0);
    const positionLabel = formatTime(player.position || 0);

    const videoId = track.info.uri.match(/(?:youtu\.be\/|youtube\.com(?:\/embed\/|\/v\/|\/watch\?v=|\/watch\?.+&v=))([\w-]{11})/)?.[1];
    const rawThumb = track.info.image || track.info.artworkUrl || track.info.thumbnail;
    const thumbnail = (rawThumb && typeof rawThumb === 'string' && rawThumb.length > 10 && !rawThumb.includes('1x1.png'))
        ? rawThumb.replace('hqdefault', 'mqdefault')
        : (videoId ? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg` : null);

    const isSpotify = track.info.sourceName === 'spotify' || (track.info.uri && track.info.uri.includes('spotify.com'));
    const displayTitle = isSpotify ? track.info.title : cleanTitle(track.info.title, track.info.author);
    const authorName = isSpotify ? track.info.author : track.info.author.replace(/\s*-\s*Topic\s*$/i, '').trim();

    const sourceNameRaw = track.info.sourceName || 'Unknown';
    let sourceNameFormatted = sourceNameRaw.charAt(0).toUpperCase() + sourceNameRaw.slice(1);
    if (sourceNameRaw === 'youtube') sourceNameFormatted = '<:youtube:1562334001413234738> YouTube';
    else if (sourceNameRaw === 'soundcloud') sourceNameFormatted = '<:soundcloud:1562334008191230012> SoundCloud';
    else if (sourceNameRaw === 'spotify') sourceNameFormatted = '<:spotify:1562334012012236980> Spotify';
    else if (sourceNameRaw === 'ytmusic') sourceNameFormatted = '<:YoutubeMusic:1562334004529602562> YouTube Music';
    else sourceNameFormatted = `<:YoutubeMusic:1562334004529602562> ${sourceNameFormatted}`;

    const filterEmojis = require('./filterEmojis');
    const { MediaGalleryBuilder, MediaGalleryItemBuilder } = require('discord.js');

    const container = new ContainerBuilder();
    if (thumbnail) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(thumbnail)));

    return container
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### ${displayTitle}`),
            new TextDisplayBuilder().setContent(`> \` ${authorName.substring(0, 25)} \` - \` ${durationLabel} \`\n> -# Source: ${sourceNameFormatted}`)
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId('nop_music_loop').setStyle(ButtonStyle.Secondary).setEmoji(filterEmojis.controls.loop),
                new ButtonBuilder().setCustomId('nop_music_toggle_pause').setStyle(ButtonStyle.Secondary).setEmoji(isPaused ? filterEmojis.controls.play : filterEmojis.controls.pause),
                new ButtonBuilder().setCustomId('nop_music_skip').setStyle(ButtonStyle.Secondary).setEmoji(filterEmojis.controls.skip),
                new ButtonBuilder().setCustomId('nop_music_stop').setStyle(ButtonStyle.Secondary).setEmoji(filterEmojis.controls.stop),
                new ButtonBuilder().setCustomId('nop_music_like').setStyle(ButtonStyle.Secondary).setEmoji(filterEmojis.controls.like)
            )
        );
}

module.exports = { buildPlayerPayload, buildNowPlayingContainer, formatTime, cleanTitle };
