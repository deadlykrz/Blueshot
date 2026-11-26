const SpotifyWebApi = require('spotify-web-api-node');
const fetch = require('node-fetch');
const spotifyUrlInfo = require('spotify-url-info')(fetch);
const spotifyApi = new SpotifyWebApi({
    clientId: process.env.SPOTIFY_ID || '83c98500a89a4a5eae6fa819643644b8',
    clientSecret: process.env.SPOTIFY_SECRET || 'b2627d1bf6c846d98e102fe58e656892'
});

let tokenExpiry = 0;
let lastTokenAttempt = 0;
let isSpotifyDisabled = false;
let rateLimitExpiry = 0;

// In-memory cache to prevent redundant requests
const cache = {
    resolve: new Map(),
    recommendations: new Map(),
    multiRec: new Map(),
    artistTracks: new Map(),
    similarVibe: new Map(),
    trackId: new Map(),
    search: new Map()
};

// Periodic cache cleaner to prevent memory leaks (runs every 30 minutes)
setInterval(() => {
    const now = Date.now();
    let cleanedCount = 0;
    for (const [cacheName, cacheMap] of Object.entries(cache)) {
        for (const [key, entry] of cacheMap.entries()) {
            if (now >= entry.expiry) {
                cacheMap.delete(key);
                cleanedCount++;
            }
        }
    }
    if (cleanedCount > 0) {
        console.log(`[SPOTIFY] Cache Cleaned: Removed ${cleanedCount} expired entries.`);
    }
}, 1800000).unref();

/**
 * Handles Spotify API errors, detects 429 rate limit errors, and sets the backoff timestamp.
 * @param {Error} error 
 * @param {string} context 
 */
function handleSpotifyError(error, context = '') {
    if (error.statusCode === 429) {
        const retryAfter = parseInt(error.headers?.['retry-after'] || error.headers?.['Retry-After'], 10) || 60;
        rateLimitExpiry = Date.now() + (retryAfter * 1000);
        console.error(`[SPOTIFY] 429 Rate Limited in [${context}]. Pausing all API calls for ${retryAfter} seconds.`);
    } else {
        console.error(`[SPOTIFY] ${context} Error:`, error.message || error);
    }
}

/**
 * Checks if the bot is currently rate limited by Spotify.
 * @returns {boolean}
 */
function checkRateLimit() {
    if (Date.now() < rateLimitExpiry) {
        const remainingSecs = Math.ceil((rateLimitExpiry - Date.now()) / 1000);
        // Print warning only once in a while or when requested
        return true;
    }
    return false;
}

async function ensureToken() {
    if (isSpotifyDisabled) return false;
    if (Date.now() < tokenExpiry) return true;
    if (checkRateLimit()) return false;
    
    // Prevent flooding attempts (wait 5 mins after a failure)
    if (Date.now() - lastTokenAttempt < 300000) return false;

    lastTokenAttempt = Date.now();
    try {
        const data = await spotifyApi.clientCredentialsGrant();
        spotifyApi.setAccessToken(data.body['access_token']);
        tokenExpiry = Date.now() + (data.body['expires_in'] * 1000) - 60000;
        console.log('[SPOTIFY] Access token refreshed.');
        return true;
    } catch (error) {
        if (error.statusCode === 429) {
            handleSpotifyError(error, 'TokenGrant');
        } else if (error.body?.error === 'invalid_client') {
            console.error('[SPOTIFY] CRITICAL: Invalid credentials. Spotify discovery disabled.');
            isSpotifyDisabled = true;
        } else {
            console.warn(`[SPOTIFY] Failed to refresh token: ${error.message}`);
        }
        return false;
    }
}

async function resolveSpotify(url) {
    if (checkRateLimit()) return null;
    if (!(await ensureToken())) return null;

    const cacheKey = url.trim();
    if (cache.resolve.has(cacheKey)) {
        const cached = cache.resolve.get(cacheKey);
        if (Date.now() < cached.expiry) {
            return cached.data;
        }
        cache.resolve.delete(cacheKey);
    }

    try {
        let result = null;
        if (url.includes('/track/')) {
            const id = url.split('/track/')[1].split('?')[0];
            const data = await spotifyApi.getTrack(id);
            const track = data.body;
            result = {
                type: 'track',
                tracks: [{ name: track.name, artist: track.artists[0].name }],
                thumbnail: track.album.images[0]?.url
            };
        } else if (url.includes('/album/')) {
            const id = url.split('/album/')[1].split('?')[0];
            const data = await spotifyApi.getAlbum(id);
            const album = data.body;
            result = {
                type: 'playlist',
                name: album.name,
                tracks: album.tracks.items.map(t => ({ name: t.name, artist: t.artists[0].name })),
                thumbnail: album.images[0]?.url
            };
        } else if (url.includes('/playlist/')) {
            const id = url.split('/playlist/')[1].split('?')[0];
            const tracks = [];
            let offset = 0;
            let limit = 100;
            let total = 1;
            let playlistName = 'Spotify Playlist';
            let thumbnail = '';

            const initialData = await spotifyApi.getPlaylist(id);
            playlistName = initialData.body.name || 'Spotify Playlist';
            thumbnail = initialData.body.images?.[0]?.url || '';
            total = initialData.body.tracks?.total || 0;

            while (tracks.length < total && tracks.length < 500) { // Limit to 500 for performance
                const data = await spotifyApi.getPlaylistTracks(id, { offset, limit });
                tracks.push(...data.body.items.filter(i => i.track).map(i => ({ name: i.track.name, artist: i.track.artists[0].name })));
                offset += limit;
            }

            result = {
                type: 'playlist',
                name: playlistName,
                tracks: tracks,
                thumbnail: thumbnail
            };
        }

        if (result && result.tracks.length > 0) {
            // Cache resolve results for 24 hours
            cache.resolve.set(cacheKey, { data: result, expiry: Date.now() + 24 * 60 * 60 * 1000 });
            return result;
        } else {
            throw new Error("Empty tracks");
        }
    } catch (e) {
        // Fallback to spotify-url-info if API fails or returns empty (e.g. 403 on playlists)
        try {
            const data = await spotifyUrlInfo.getData(url);
            let result = null;
            if (data.type === 'track') {
                result = {
                    type: 'track',
                    tracks: [{ name: data.title || data.name, artist: (data.subtitle || data.artists?.map(a => a.name).join(', ') || 'Unknown Artist').replace(/,\s*$/, '') }],
                    thumbnail: data.coverArt?.sources?.[0]?.url || data.coverArt?.url || data.thumbnail
                };
            } else if (data.type === 'playlist' || data.type === 'album') {
                result = {
                    type: 'playlist',
                    name: data.title || data.name,
                    tracks: data.trackList ? data.trackList.map(t => ({
                        name: t.title || t.name,
                        artist: (t.subtitle || 'Unknown Artist').replace(/,\s*$/, '')
                    })) : [],
                    thumbnail: data.coverArt?.sources?.[0]?.url || data.coverArt?.url || data.thumbnail
                };
            }
            if (result && result.tracks.length > 0) {
                cache.resolve.set(cacheKey, { data: result, expiry: Date.now() + 24 * 60 * 60 * 1000 });
                return result;
            }
        } catch (err) {
            console.error('[SPOTIFY] url-info fallback failed:', err.message);
        }

        handleSpotifyError(e, 'Resolve');
        return null;
    }
}

let isRecommendationsDisabled = false;

async function getRecommendations(trackName, artistName, limit = 5) {
    if (isRecommendationsDisabled) return [];
    if (checkRateLimit()) return [];
    if (!(await ensureToken())) return [];

    const cacheKey = `${trackName.toLowerCase()}:${artistName.toLowerCase()}:${limit}`;
    if (cache.recommendations.has(cacheKey)) {
        const cached = cache.recommendations.get(cacheKey);
        if (Date.now() < cached.expiry) {
            return cached.data;
        }
        cache.recommendations.delete(cacheKey);
    }

    try {
        const searchData = await spotifyApi.searchTracks(`track:${trackName} artist:${artistName}`, { limit: 1 });
        const foundTrack = searchData.body.tracks.items[0];

        if (!foundTrack) return [];

        const recommendations = await spotifyApi.getRecommendations({
            seed_tracks: [foundTrack.id],
            limit: limit
        });

        const result = recommendations.body.tracks.map(t => ({
            name: t.name,
            artist: t.artists[0].name,
            uri: t.external_urls.spotify,
            popularity: t.popularity
        }));

        // Cache recommendations for 12 hours
        cache.recommendations.set(cacheKey, { data: result, expiry: Date.now() + 12 * 60 * 60 * 1000 });
        return result;
    } catch (e) {
        if (e.statusCode === 404 || e.message?.includes('Not Found')) {
            isRecommendationsDisabled = true;
        } else {
            handleSpotifyError(e, 'Recommendations');
        }
        return [];
    }
}

async function getMultiRecommendations(trackIds, limit = 10) {
    if (isRecommendationsDisabled) return [];
    if (checkRateLimit()) return [];
    if (!(await ensureToken())) return [];

    const cacheKey = `${trackIds.slice(0, 5).sort().join(',')}:${limit}`;
    if (cache.multiRec.has(cacheKey)) {
        const cached = cache.multiRec.get(cacheKey);
        if (Date.now() < cached.expiry) {
            return cached.data;
        }
        cache.multiRec.delete(cacheKey);
    }

    try {
        const recommendations = await spotifyApi.getRecommendations({
            seed_tracks: trackIds.slice(0, 5), // Spotify allows max 5 seeds
            limit: limit
        });

        const result = recommendations.body.tracks.map(t => ({
            name: t.name,
            artist: t.artists[0].name,
            uri: t.external_urls.spotify,
            id: t.id,
            popularity: t.popularity
        }));

        // Cache multi recommendations for 12 hours
        cache.multiRec.set(cacheKey, { data: result, expiry: Date.now() + 12 * 60 * 60 * 1000 });
        return result;
    } catch (e) {
        if (e.statusCode === 404 || e.message?.includes('Not Found')) {
            isRecommendationsDisabled = true;
        } else {
            handleSpotifyError(e, 'Multi-Rec');
        }
        return [];
    }
}

async function getArtistTracks(artistName, limit = 10) {
    if (checkRateLimit()) return [];
    if (!(await ensureToken())) return [];

    const cacheKey = `${artistName.toLowerCase()}:${limit}`;
    if (cache.artistTracks.has(cacheKey)) {
        const cached = cache.artistTracks.get(cacheKey);
        if (Date.now() < cached.expiry) {
            return cached.data;
        }
        cache.artistTracks.delete(cacheKey);
    }

    try {
        const searchArtist = await spotifyApi.searchArtists(artistName, { limit: 1 });
        const artist = searchArtist.body.artists.items[0];
        if (!artist) return [];

        const topTracks = await spotifyApi.getArtistTopTracks(artist.id, 'US');
        const result = topTracks.body.tracks.slice(0, limit).map(t => ({
            name: t.name,
            artist: t.artists[0].name,
            uri: t.external_urls.spotify,
            id: t.id
        }));

        // Cache artist top tracks for 12 hours
        cache.artistTracks.set(cacheKey, { data: result, expiry: Date.now() + 12 * 60 * 60 * 1000 });
        return result;
    } catch (e) {
        handleSpotifyError(e, 'ArtistTracks');
        return [];
    }
}

async function getSimilarVibeTracks(artistName, limit = 10) {
    if (checkRateLimit()) return [];
    if (!(await ensureToken())) return [];

    const cacheKey = `${artistName.toLowerCase()}:${limit}`;
    if (cache.similarVibe.has(cacheKey)) {
        const cached = cache.similarVibe.get(cacheKey);
        if (Date.now() < cached.expiry) {
            return cached.data;
        }
        cache.similarVibe.delete(cacheKey);
    }

    try {
        const searchArtist = await spotifyApi.searchArtists(artistName, { limit: 1 });
        const artist = searchArtist.body.artists.items[0];
        if (!artist) return [];

        const relatedRes = await spotifyApi.getArtistRelatedArtists(artist.id);
        const relatedArtists = relatedRes.body.artists;

        if (relatedArtists && relatedArtists.length > 0) {
            const count = Math.min(relatedArtists.length, 5);
            const chosenArtist = relatedArtists[Math.floor(Math.random() * count)];

            const topTracks = await spotifyApi.getArtistTopTracks(chosenArtist.id, 'US');
            const result = topTracks.body.tracks.slice(0, limit).map(t => ({
                name: t.name,
                artist: t.artists[0].name,
                uri: t.external_urls.spotify,
                id: t.id
            }));

            // Since it chooses a random related artist and top tracks change infrequently, cache for 2 hours
            cache.similarVibe.set(cacheKey, { data: result, expiry: Date.now() + 2 * 60 * 60 * 1000 });
            return result;
        }
    } catch (e) {
        handleSpotifyError(e, 'SimilarVibe');
    }
    return [];
}

async function getTrackId(name, artist) {
    if (checkRateLimit()) return null;
    if (!(await ensureToken())) return null;

    const cacheKey = `${name.toLowerCase()}:${artist.toLowerCase()}`;
    if (cache.trackId.has(cacheKey)) {
        const cached = cache.trackId.get(cacheKey);
        if (Date.now() < cached.expiry) {
            return cached.data;
        }
        cache.trackId.delete(cacheKey);
    }

    try {
        const res = await spotifyApi.searchTracks(`track:${name} artist:${artist}`, { limit: 1 });
        const result = res.body.tracks.items[0]?.id || null;

        // Cache track IDs for 24 hours
        cache.trackId.set(cacheKey, { data: result, expiry: Date.now() + 24 * 60 * 60 * 1000 });
        return result;
    } catch (e) {
        handleSpotifyError(e, 'TrackId');
        return null;
    }
}

async function searchTracks(query, limit = 5) {
    if (checkRateLimit()) return [];
    if (!(await ensureToken())) return [];

    const cacheKey = `${query.toLowerCase()}:${limit}`;
    if (cache.search.has(cacheKey)) {
        const cached = cache.search.get(cacheKey);
        if (Date.now() < cached.expiry) {
            return cached.data;
        }
        cache.search.delete(cacheKey);
    }

    try {
        const res = await spotifyApi.searchTracks(query, { limit });
        const result = res.body.tracks.items.map(t => ({
            name: t.name,
            artist: t.artists[0].name,
            uri: t.external_urls.spotify,
            thumbnail: t.album.images[0]?.url
        }));

        // Cache search queries for 12 hours
        cache.search.set(cacheKey, { data: result, expiry: Date.now() + 12 * 60 * 60 * 1000 });
        return result;
    } catch (e) {
        handleSpotifyError(e, 'Search');
        return [];
    }
}

module.exports = { resolveSpotify, getRecommendations, getMultiRecommendations, getArtistTracks, getSimilarVibeTracks, getTrackId, searchTracks };
