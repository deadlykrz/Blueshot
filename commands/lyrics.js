const {
    SlashCommandBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    ComponentType,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    MessageFlags
} = require("discord.js");
const axios = require("axios");
const lyricsFinder = require("@flytri/lyrics-finder");

class LyricsManager {
    constructor() {
        this.sources = [
            this.fetchFromLyricsFinder.bind(this),
            this.fetchFromLRCLib.bind(this),
            this.fetchFromGenius.bind(this),
        ];
    }

    async fetchFromLyricsFinder(title, artist) {
        try {
            const lyrics = await lyricsFinder(artist, title);
            if (lyrics && lyrics.length > 0) return { lyrics, source: "Lyrics Finder", synced: null };
        } catch (e) { }
        return null;
    }

    async fetchFromLRCLib(title, artist) {
        try {
            const response = await axios.get(`https://lrclib.net/api/search?track_name=${encodeURIComponent(title)}&artist_name=${encodeURIComponent(artist)}`, { timeout: 5000 });
            if (response.data && response.data.length > 0) {
                const result = response.data[0];
                return { lyrics: result.plainLyrics || result.syncedLyrics, source: "LRClib", synced: result.syncedLyrics || null };
            }
        } catch (e) { }
        return null;
    }

    async fetchFromGenius(title, artist) {
        try {
            const response = await axios.get(`https://some-random-api.com/lyrics?title=${encodeURIComponent(artist + " " + title)}`, { timeout: 5000 });
            if (response.data && response.data.lyrics) return { lyrics: response.data.lyrics, source: "Some Random API", synced: null };
        } catch (e) { }
        return null;
    }

    async fetchLyrics(title, artist) {
        for (const source of this.sources) {
            const res = await source(title, artist);
            if (res && res.lyrics) return res;
        }
        return null;
    }
}

function parseSyncedLyrics(syncedLyrics) {
    if (!syncedLyrics) return null;
    return syncedLyrics.split("\n").map(line => {
        const match = line.match(/\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/);
        if (match) {
            return { time: parseInt(match[1]) * 60000 + parseInt(match[2]) * 1000 + parseInt(match[3].padEnd(3, "0")), text: match[4].trim() };
        }
        return null;
    }).filter(l => l && l.text).sort((a, b) => a.time - b.time);
}

const formatTime = (ms) => {
    const s = Math.floor((ms / 1000) % 60);
    const m = Math.floor((ms / (1000 * 60)) % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName("lyrics")
        .setDescription("Display lyrics for the currently playing song"),

    async execute(interaction) {
        const player = interaction.client.poru.players.get(interaction.guild.id);
        if (!player || !player.currentTrack) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **No song is currently playing.**`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        await interaction.deferReply();
        const track = player.currentTrack;
        const lyricsManager = new LyricsManager();
        const result = await lyricsManager.fetchLyrics(track.info.title, track.info.author);

        if (!result) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **No lyrics found for \`${track.info.title}\`**`));
            return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        const { lyrics, source, synced } = result;
        const hasSyncedLyrics = !!synced;

        const mainDisplay = new TextDisplayBuilder().setContent(
            `<:TickYes:1562333941804040233> **Lyrics for ${track.info.title}**\n` +
            `> - **Artist:** \`${track.info.author}\` | **Source:** \`${source}\`\n` +
            `> - **Sync:** \`${hasSyncedLyrics ? 'Available' : 'Unavailable'}\``
        );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("static_lyrics").setLabel("Static").setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId("live_sync").setLabel("Live Sync").setStyle(ButtonStyle.Secondary).setDisabled(!hasSyncedLyrics),
            new ButtonBuilder().setCustomId("close_lyrics").setLabel("Close").setStyle(ButtonStyle.Danger)
        );

        const container = new ContainerBuilder().addTextDisplayComponents(mainDisplay).addActionRowComponents(row);
        const responseMsg = await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });

        // Ensure we can fetch reply if it's a mock interaction
        const msgObj = interaction.fetchReply ? await interaction.fetchReply() : responseMsg;
        const collector = msgObj.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

        collector.on("collect", async (i) => {
            if (i.user.id !== interaction.user.id) return i.reply({ content: "Not authorized", flags: MessageFlags.Ephemeral });
            await i.deferUpdate();

            if (i.customId === "close_lyrics") {
                collector.stop();
                return interaction.deleteReply().catch(() => { });
            }

            if (i.customId === "static_lyrics") {
                collector.stop();
                await showStaticLyrics(interaction, track, lyrics, source);
            } else if (i.customId === "live_sync") {
                collector.stop();
                const syncedLines = parseSyncedLyrics(synced);
                await showLiveSyncLyrics(interaction, track, syncedLines, player, source);
            }
        });
    }
};

async function showStaticLyrics(interaction, track, lyrics, source) {
    const lines = lyrics.split("\n").filter(l => l.trim());
    const pages = [];
    for (let i = 0; i < lines.length; i += 15) pages.push(lines.slice(i, i + 15).join("\n"));
    let currentPage = 0;

    const update = async () => {
        const display = new TextDisplayBuilder().setContent(
            `<:TickYes:1562333941804040233> **${track.info.title}**\n\n${pages[currentPage]}\n\n` +
            `-# Page ${currentPage + 1}/${pages.length} | Source: ${source}`
        );

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("prev").setLabel("Previous").setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 0),
            new ButtonBuilder().setCustomId("next").setLabel("Next").setStyle(ButtonStyle.Secondary).setDisabled(currentPage === pages.length - 1),
            new ButtonBuilder().setCustomId("close").setLabel("Close").setStyle(ButtonStyle.Danger)
        );

        const container = new ContainerBuilder().addTextDisplayComponents(display).addActionRowComponents(buttons);
        await interaction.editReply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    };

    await update();
    const msgObj = interaction.fetchReply ? await interaction.fetchReply() : null;
    if (!msgObj) return; // Should not happen with new fix

    const collector = msgObj.createMessageComponentCollector({ componentType: ComponentType.Button, time: 300000 });

    collector.on("collect", async (i) => {
        if (i.user.id !== interaction.user.id) return;
        await i.deferUpdate();
        if (i.customId === "prev") currentPage = Math.max(0, currentPage - 1);
        else if (i.customId === "next") currentPage = Math.min(pages.length - 1, currentPage + 1);
        else if (i.customId === "close") { collector.stop(); return interaction.deleteReply().catch(() => { }); }
        await update();
    });
}

async function showLiveSyncLyrics(interaction, track, syncedLines, player, source) {
    let updateInterval;
    let isActive = true;
    let lastIndex = -1;

    const updateLyrics = async () => {
        if (!isActive) return clearInterval(updateInterval);
        const p = interaction.client.poru.players.get(interaction.guild.id);
        if (!p || !p.isPlaying) { isActive = false; return clearInterval(updateInterval); }

        const position = p.position || 0;
        const duration = track.info.length || 0;
        let currentIndex = 0;
        for (let i = syncedLines.length - 1; i >= 0; i--) {
            if (position >= syncedLines[i].time) { currentIndex = i; break; }
        }

        if (currentIndex !== lastIndex) {
            lastIndex = currentIndex;
            const start = Math.max(0, currentIndex - 3);
            const end = Math.min(syncedLines.length, currentIndex + 4);
            let text = "";
            for (let i = start; i < end; i++) text += i === currentIndex ? `**► ${syncedLines[i].text}**\n` : `${syncedLines[i].text}\n`;

            const percentage = position / duration;
            const progressPos = Math.floor(25 * percentage);
            const progressBar = "─".repeat(Math.max(0, progressPos)) + "○" + "─".repeat(Math.max(0, 25 - progressPos));

            const display = new TextDisplayBuilder().setContent(
                `<:TickYes:1562333941804040233> **${track.info.title}**\n` +
                `> - **Artist:** \`${track.info.author}\` | **Source:** \`${source}\`\n` +
                `> - \`${formatTime(position)} ${progressBar} ${formatTime(duration)}\`\n\n` +
                `${text}`
            );

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("back").setLabel("Static").setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId("close").setLabel("Close").setStyle(ButtonStyle.Danger)
            );

            await interaction.editReply({ components: [new ContainerBuilder().addTextDisplayComponents(display).addActionRowComponents(row)], flags: MessageFlags.IsComponentsV2 }).catch(() => { isActive = false; clearInterval(updateInterval); });
        }
    };

    await updateLyrics();
    updateInterval = setInterval(updateLyrics, 2000);

    const msgObj = interaction.fetchReply ? await interaction.fetchReply() : null;
    if (!msgObj) return;

    const collector = msgObj.createMessageComponentCollector({ componentType: ComponentType.Button, time: 600000 });

    collector.on("collect", async (i) => {
        if (i.user.id !== interaction.user.id) return;
        await i.deferUpdate();
        if (i.customId === "close") { isActive = false; collector.stop(); return interaction.deleteReply().catch(() => { }); }
        if (i.customId === "back") { isActive = false; collector.stop(); await showStaticLyrics(interaction, track, syncedLines.map(l => l.text).join("\n"), source); }
    });
}
