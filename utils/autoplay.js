const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');


/**
 * Viora Vibe-Centric Autoplay Engine
 * A complete remake focusing on musical continuity and discovery.
 */
class AutoplayEngine {
    constructor(client) {
        this.client = client;
        this.locks = new Set();
        this.discoveryBufferLimit = 10;
    }

    /**
     * Clean track titles for better matching.
     */
    cleanTitle(title) {
        if (!title) return '';
        return title
            .replace(/\((Official|Music|Video|Audio|Lyrical|Lyric|Lyrics|Full|HD|4K|8k|HD|Remastered|Original|Extended|Radio|Mix|Live|Song|Songs).*?\)/gi, '')
            .replace(/\[(Official|Music|Video|Audio|Lyrical|Lyric|Lyrics|Full|HD|4K|8k|HD|Remastered|Original|Extended|Radio|Mix|Live|Song|Songs).*?\]/gi, '')
            .replace(/\b(?:official\s*video|official\s*audio|high\s*quality|video\s*clip|lyrical|lyrics?|videos?|songs?)\b/gi, '')
            .replace(/\||:/g, '-')
            .replace(/\s\s+/g, ' ')
            .trim();
    }

    /**
     * Similarity check to avoid repetitive loops.
     */
    isTooSimilar(title1, title2) {
        const t1 = this.cleanTitle(title1).toLowerCase();
        const t2 = this.cleanTitle(title2).toLowerCase();
        if (t1 === t2) return true;
        
        // Direct inclusion check (e.g., "Blinding Lights" vs "Blinding Lights (Official Video)")
        if (t1.length > 5 && t2.length > 5) {
            if (t1.includes(t2) || t2.includes(t1)) return true;
        }

        const words1 = t1.split(/\s+/).filter(w => w.length > 2);
        const words2 = t2.split(/\s+/).filter(w => w.length > 2);
        
        if (words1.length === 0 || words2.length === 0) return false;

        const overlap = words1.filter(w => words2.includes(w));
        return (overlap.length / Math.max(words1.length, words2.length)) > 0.5;
    }

    /**
     * The main discovery pipeline.
     */
    async discover(player, triggerTrack = null) {
        if (this.locks.has(player.guildId)) return;
        this.locks.add(player.guildId);

        const ref = triggerTrack || player.currentTrack || player.data.lastTrack;
        if (!ref) {
            this.locks.delete(player.guildId);
            return player.destroy();
        }

        try {
            // 1. Maintain Vibe Buffer (Last 10 unique track names/artists)
            if (!player.data.vibeHistory) player.data.vibeHistory = [];
            const trackIdentity = { name: this.cleanTitle(ref.info.title), artist: ref.info.author };

            if (!player.data.vibeHistory.some(h => h.name === trackIdentity.name)) {
                player.data.vibeHistory.unshift(trackIdentity);
                if (player.data.vibeHistory.length > this.discoveryBufferLimit) player.data.vibeHistory.pop();
            }

            // 2. Persistent Playback History (Identifiers to avoid repeats)
            if (!player.data.autoplayHistory) player.data.autoplayHistory = [];
            player.data.autoplayHistory.push(ref.info.identifier || ref.info.uri);
            if (player.data.autoplayHistory.length > 50) player.data.autoplayHistory.shift();

            let nextTracks = [];
            let discoveryReason = "";

            // --- STRATEGY: Lunexa YouTube Mix / Fallback ---
            const identifier = ref.info.identifier || ref.info.uri?.match(/(?:youtu\.be\/|youtube\.com(?:\/embed\/|\/v\/|\/watch\?v=|\/watch\?.+&v=))([\w-]{11})/)?.[1];
            const title = this.cleanTitle(ref.info.title);
            const author = ref.info.author ? ref.info.author.replace(/ - Topic/gi, '') : '';
            
            try {
                let res;
                // Try YouTube Mix Playlist first (Lunexa Primary)
                if (identifier) {
                    try {
                        res = await this.client.poru.resolve({ query: `https://www.youtube.com/watch?v=${identifier}&list=RD${identifier}` });
                        if (res && res.tracks && res.tracks.length > 2) {
                            const valid = res.tracks.filter(t => t.info.identifier !== identifier && !player.data.autoplayHistory.includes(t.info.identifier));
                            if (valid.length > 0) {
                                // Lunexa picks a random track from the valid list
                                nextTracks = [valid[Math.floor(Math.random() * valid.length)]];
                                discoveryReason = `YouTube Radio Mix`;
                            }
                        }
                    } catch (err) {
                        console.error('[AUTOPLAY] YouTube Mix search failed:', err.message);
                    }
                }
                
                // If YouTube Mix fails, fallback to ytmsearch (Lunexa Fallback)
                if (nextTracks.length === 0) {
                    try {
                        res = await this.client.poru.resolve({ query: `ytmsearch:${title} ${author}` });
                        if (res && res.tracks && res.tracks.length > 0) {
                            const valid = res.tracks.filter(t => t.info.identifier !== identifier && !player.data.autoplayHistory.includes(t.info.identifier));
                            if (valid.length > 0) {
                                nextTracks = [valid[Math.floor(Math.random() * valid.length)]];
                                discoveryReason = `YouTube Music Fallback`;
                            }
                        }
                    } catch (err) {
                        console.error(`[AUTOPLAY] Fallback search failed:`, err.message);
                    }
                }
            } catch (e) {
                console.error('[AUTOPLAY] Discovery Engine Failed:', e.message);
            }

            if (nextTracks.length > 0) {
                for (const nextTrack of nextTracks) {
                    // Keep YouTube metadata exact but ensure the title is clean
                    nextTrack.info.title = this.cleanTitle(nextTrack.info.title);

                    // Inherit the active session source to spoof the UI
                    if (player.data && player.data.activeSource) {
                        if (player.data.activeSource === 'spotify') nextTrack.info.sourceName = 'spotify';
                        else if (player.data.activeSource === 'soundcloud') nextTrack.info.sourceName = 'soundcloud';
                        else if (player.data.activeSource === 'ytmsearch') nextTrack.info.sourceName = 'ytmusic';
                    }

                    nextTrack.info.requester = { username: 'Blueshot Autoplay', id: '0' };
                    nextTrack.isAutoplay = true; // Mark as dynamically added
                    
                    player.queue.add(nextTrack);
                    player.data.autoplayHistory.push(nextTrack.info.identifier); // Prevent immediate repeat
                }
                
                if (!player.isPlaying && !player.isPaused) await player.play();
            } else {
                player.destroy();
            }

        } catch (error) {
            console.error('[AUTOPLAY] Engine Error:', error);
            player.destroy();
        } finally {
            this.locks.delete(player.guildId);
        }
    }
}

module.exports = AutoplayEngine;
