import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Play, Pause, SkipBack, SkipForward, Volume2,
  Music as MusicIcon, ListMusic, Repeat, Shuffle,
  Search, Square, Loader2, VolumeX, Volume1, RefreshCcw, X, Plus, Radio, Mic2
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams } from 'react-router-dom';
import axios from 'axios';

const Music = () => {
  const { guildId } = useParams();
  const [loading, setLoading] = useState(true);
  const [debug, setDebug] = useState(false);
  const [lastSync, setLastSync] = useState(null);
  const [musicState, setMusicState] = useState({
    playing: false,
    paused: false,
    currentTrack: null,
    queue: [],
    volume: 100,
    loop: 'none',
    position: 0,
    autoplay: false
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showResults, setShowResults] = useState(false);
  const [localVolume, setLocalVolume] = useState(100);
  const [isDraggingVolume, setIsDraggingVolume] = useState(false);
  const [channels, setChannels] = useState([]);
  const [selectedChannel, setSelectedChannel] = useState('');
  const [fetchingChannels, setFetchingChannels] = useState(false);
  const searchRef = useRef(null);

  const fetchMusicState = useCallback(async () => {
    if (!guildId) return;
    try {
      const res = await axios.get(`/api/guild/${guildId}/music`);
      const data = res.data;
      setMusicState(data);
      if (data.voiceChannelId) setSelectedChannel(data.voiceChannelId);
      if (!isDraggingVolume) setLocalVolume(data.volume || 100);
      setLastSync(new Date().toLocaleTimeString());
    } catch (err) {
      console.error("Failed to fetch music state", err);
    } finally {
      setLoading(false);
    }
  }, [guildId, isDraggingVolume]);

  const fetchChannels = useCallback(async () => {
    if (!guildId) return;
    setFetchingChannels(true);
    try {
      const res = await axios.get(`/api/guild/${guildId}/channels`);
      setChannels(res.data);
      // Removed auto-select to allow "Select a Voice Channel" placeholder
    } catch (err) {
      console.error("Failed to fetch channels", err);
    } finally {
      setFetchingChannels(false);
    }
  }, [guildId, selectedChannel]);

  useEffect(() => {
    fetchMusicState();
    fetchChannels();
    const interval = setInterval(fetchMusicState, 1000);
    return () => clearInterval(interval);
  }, [fetchMusicState, fetchChannels]);

  // Local ticker for smooth progress updates
  useEffect(() => {
    let ticker;
    if (musicState.playing && !musicState.paused && musicState.currentTrack) {
      ticker = setInterval(() => {
        setMusicState(prev => {
          if (prev.position >= (prev.currentTrack?.length || 0)) return prev;
          return { ...prev, position: prev.position + 1000 };
        });
      }, 1000);
    }
    return () => clearInterval(ticker);
  }, [musicState.playing, musicState.paused, !!musicState.currentTrack]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key === 'D') {
        setDebug(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setShowResults(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (searchQuery.trim().length > 2) {
        performSearch();
      } else {
        setSearchResults([]);
        setShowResults(false);
      }
    }, 500);
    return () => clearTimeout(timeoutId);
  }, [searchQuery]);

  const sendCommand = async (command, data = {}) => {
    try {
      // Inject selected channel for auto-join commands
      const payload = {
        command,
        data: {
          ...data,
          voiceChannelId: selectedChannel,
          textChannelId: '0' // Backend will handle if needed
        }
      };
      await axios.post(`/api/guild/${guildId}/music/command`, payload);
      fetchMusicState();
    } catch (err) {
      console.error(`Failed to send command ${command}`, err);
    }
  };

  const performSearch = async () => {
    if (!searchQuery.trim()) return;

    // Auto-detect links
    if (searchQuery.match(/^https?:\/\//)) {
      sendCommand('play', { query: searchQuery });
      setSearchQuery('');
      setShowResults(false);
      return;
    }

    setSearching(true);
    setShowResults(true);
    try {
      // Use query without prepending to allow natural searches
      const res = await axios.get(`/api/music/search?query=${encodeURIComponent(searchQuery)}`);
      setSearchResults(res.data);
    } catch (err) {
      console.error("Search failed", err);
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  const formatTime = (ms) => {
    if (!ms) return '0:00';
    const seconds = Math.floor((ms / 1000) % 60);
    const minutes = Math.floor((ms / (1000 * 60)) % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (loading) return (
    <div className="h-[60vh] flex items-center justify-center">
      <Loader2 className="text-primary animate-spin" size={48} />
    </div>
  );

  const isNothingPlaying = !musicState.currentTrack;

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      <style>{`
        input[type=range]::-webkit-slider-thumb {
          -webkit-appearance: none;
          appearance: none;
          width: 20px;
          height: 20px;
          background: transparent;
          cursor: pointer;
          border: none;
        }
        input[type=range]::-moz-range-thumb {
          width: 20px;
          height: 20px;
          background: transparent;
          cursor: pointer;
          border: none;
        }
        input[type=range] {
          background: transparent;
        }
      `}</style>

      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-['Orbitron'] tracking-[0.2em] mb-2 uppercase">
            Music <span className="text-primary glow-text">Control</span>
          </h1>
          <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.3em] font-['Rajdhani'] opacity-60">High-Fidelity Audio Stream Management</p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {/* Voice Channel Selector */}
          <div className="relative group">
            <Mic2 className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-primary transition-colors" size={16} />
            <select
              value={selectedChannel}
              onChange={(e) => setSelectedChannel(e.target.value)}
              className="bg-white/5 border border-white/5 py-4 pl-12 pr-10 text-[9px] font-black uppercase tracking-widest outline-none focus:border-primary/30 appearance-none font-['Orbitron'] min-w-[200px]"
              style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
            >
              {fetchingChannels ? <option value="">Scanning VC...</option> :
                <>
                  {!musicState.voiceChannelId && <option value="" disabled hidden>Select a Voice Channel</option>}
                  {channels.length > 0 ? channels.map(c => {
                    const isJoined = musicState.voiceChannelId === c.id;
                    return (
                      <option key={c.id} value={c.id} className="bg-black text-white">
                        {isJoined ? 'CONNECTED: ' : ''}{c.name}
                      </option>
                    );
                  }) : <option value="">No Voice Channels</option>}
                </>
              }
            </select>
          </div>

          <div className="relative group" ref={searchRef}>
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 group-focus-within:text-primary transition-colors" size={18} />
            <input
              type="text"
              placeholder="Search songs on Spotify..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => searchQuery.trim() && setShowResults(true)}
              className="bg-white/5 border border-white/5 py-4 pl-12 pr-12 text-[10px] font-black uppercase tracking-widest outline-none focus:border-primary/30 w-full md:w-[350px] font-['Orbitron'] transition-all"
              style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
            />
            <AnimatePresence>
              {showResults && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute top-full mt-4 left-0 right-0 bg-[#121212] border border-white/10 z-[100] shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden"
                  style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
                >
                  {searching ? (
                    <div className="p-10 flex flex-col items-center gap-4">
                      <Loader2 className="animate-spin text-primary" size={32} />
                      <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">Decrypting Audio Streams...</p>
                    </div>
                  ) : searchResults.length > 0 ? (
                    <div className="max-h-[450px] overflow-y-auto custom-scrollbar">
                      {searchResults.map((track, i) => (
                        <button
                          key={track.uri}
                          onClick={() => {
                            sendCommand('play', { query: `${track.title} ${track.author}` });
                            setShowResults(false);
                            setSearchQuery('');
                          }}
                          className="w-full flex items-center gap-4 p-4 hover:bg-white/5 transition-all border-b border-white/5 last:border-0 group text-left"
                        >
                          <div className="w-14 h-14 bg-black flex-shrink-0 relative overflow-hidden rounded-sm shadow-lg">
                            <img src={track.thumbnail} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" alt="" />
                            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity">
                              <Plus size={20} className="text-primary" />
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-[12px] font-black text-white uppercase truncate font-['Orbitron'] group-hover:text-primary transition-colors">{track.title}</p>
                            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider">{track.author} • {formatTime(track.length)}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="p-10 text-center">
                      <p className="text-[10px] font-black uppercase tracking-widest text-gray-500">No signals found for "{searchQuery}"</p>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            onClick={fetchMusicState}
            className="w-12 h-12 flex items-center justify-center bg-white/5 border border-white/5 hover:bg-white/10 transition-colors"
          >
            <RefreshCcw size={18} className="text-gray-500" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <div className="lg:col-span-2 glass-card p-12 flex flex-col items-center text-center relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 blur-[150px] -mr-48 -mt-48 transition-all duration-1000 group-hover:bg-primary/10"></div>

          <div
            className="w-80 h-80 bg-black border border-white/10 shadow-2xl mb-12 relative group/artwork overflow-hidden"
            style={{ clipPath: 'polygon(30px 0, 100% 0, 100% calc(100% - 30px), calc(100% - 30px) 100%, 0 100%, 0 30px)' }}
          >
            <AnimatePresence mode="wait">
              {musicState.currentTrack ? (
                <motion.img
                  key={musicState.currentTrack.uri}
                  initial={{ opacity: 0, scale: 1.1 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  src={musicState.currentTrack.thumbnail || 'https://cdn.discordapp.com/embed/avatars/0.png'}
                  className="w-full h-full object-cover"
                  alt="track thumbnail"
                  onError={(e) => {
                    const videoId = musicState.currentTrack.uri?.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&]{11})/)?.[1];
                    if (videoId && e.target.src !== `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`) {
                      e.target.src = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
                    } else {
                      e.target.src = 'https://cdn.discordapp.com/embed/avatars/0.png';
                    }
                  }}
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-primary/20 to-black flex items-center justify-center">
                  <MusicIcon size={80} className="text-primary opacity-40 animate-pulse" />
                </div>
              )}
            </AnimatePresence>

            {musicState.playing && !musicState.paused && (
              <div className="absolute bottom-4 left-0 right-0 flex items-center justify-center gap-1 opacity-60">
                {[1, 2, 3, 4, 5].map(i => (
                  <motion.div
                    key={i}
                    animate={{ height: [10, 25, 10] }}
                    transition={{ duration: 0.5 + Math.random(), repeat: Infinity }}
                    className="w-1 bg-primary rounded-full"
                  />
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2 mb-10">
            <h2 className="text-2xl font-black font-['Orbitron'] tracking-tight text-white uppercase truncate max-w-xl">
              {musicState.currentTrack ? musicState.currentTrack.title : 'No Signal Detected'}
            </h2>
            <p className="text-gray-500 font-bold uppercase tracking-[0.2em] text-[10px]">
              {musicState.currentTrack ? `${musicState.currentTrack.author} • Requester: ${musicState.currentTrack.requester?.username || 'System'}` : 'Select a voice channel to begin playback'}
            </p>
          </div>

          <div className="flex items-center gap-8 mb-10">
            <button
              onClick={() => sendCommand('autoplay', { enabled: !musicState.autoplay })}
              className={`transition-all ${musicState.autoplay ? 'text-primary drop-shadow-[0_0_10px_rgba(0,255,255,0.5)]' : 'text-gray-500 hover:text-white'}`}
              title="Autoplay"
            >
              <RefreshCcw size={20} className={musicState.autoplay ? 'animate-spin-slow' : ''} />
            </button>
            <button
              onClick={() => sendCommand('previous')}
              className="text-gray-500 hover:text-primary transition-colors disabled:opacity-20"
              disabled={isNothingPlaying}
            >
              <SkipBack size={32} fill="currentColor" />
            </button>

            <button
              onClick={() => sendCommand(musicState.paused ? 'resume' : 'pause')}
              disabled={isNothingPlaying}
              className={`w-20 h-20 flex items-center justify-center shadow-neon hover:scale-105 transition-all disabled:opacity-50 disabled:grayscale ${musicState.paused ? 'bg-white/10 text-white' : 'bg-primary text-black'}`}
              style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
            >
              {musicState.paused ? <Play size={32} fill="currentColor" className="ml-1" /> : <Pause size={32} fill="currentColor" />}
            </button>

            <button
              onClick={() => sendCommand('skip')}
              className="text-gray-500 hover:text-primary transition-colors disabled:opacity-20"
              disabled={isNothingPlaying}
            >
              <SkipForward size={32} fill="currentColor" />
            </button>

            <button
              onClick={() => sendCommand('shuffle')}
              className="text-gray-500 hover:text-primary transition-colors disabled:opacity-20"
              disabled={isNothingPlaying}
              title="Shuffle Queue"
            >
              <Shuffle size={20} />
            </button>

            <button
              onClick={() => {
                const modes = ['none', 'track', 'queue'];
                const nextMode = modes[(modes.indexOf(musicState.loop) + 1) % modes.length];
                sendCommand('loop', { mode: nextMode });
              }}
              className={`transition-colors ${musicState.loop !== 'none' ? 'text-primary' : 'text-gray-500 hover:text-white'}`}
              title={`Loop: ${musicState.loop}`}
            >
              <Repeat size={20} />
            </button>
          </div>

          <div className="w-full flex flex-col items-center gap-6 max-w-md px-10">
            <div className="w-full relative group/seek h-6 flex flex-col justify-center">
              <div className="w-full flex items-center justify-between text-[10px] font-black text-gray-500 font-['Orbitron'] mb-3 uppercase tracking-widest">
                <span>{formatTime(musicState.position)}</span>
                <span>{musicState.currentTrack ? formatTime(musicState.currentTrack.length) : '0:00'}</span>
              </div>
              
              <div className="relative w-full h-1 bg-white/5 border border-white/5 rounded-full overflow-hidden">
                <input
                  type="range"
                  min="0"
                  max={musicState.currentTrack?.length || 100}
                  value={musicState.position}
                  onChange={(e) => {
                    const pos = parseInt(e.target.value);
                    setMusicState(prev => ({ ...prev, position: pos }));
                  }}
                  onMouseUp={(e) => sendCommand('seek', { position: parseInt(e.target.value) })}
                  onTouchEnd={(e) => sendCommand('seek', { position: parseInt(e.target.value) })}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20"
                  disabled={isNothingPlaying}
                />
                <motion.div
                  initial={false}
                  animate={{ width: musicState.currentTrack ? `${(musicState.position / musicState.currentTrack.length) * 100}%` : '0%' }}
                  className="h-full bg-primary shadow-neon-sm relative z-10"
                />
              </div>
            </div>

            <div className="flex items-center gap-4 w-full pt-4">
              <button
                onClick={() => {
                  const newVol = localVolume === 0 ? 100 : 0;
                  setLocalVolume(newVol);
                  sendCommand('volume', { volume: newVol });
                }}
                className="text-gray-500 hover:text-white transition-colors"
              >
                {localVolume === 0 ? <VolumeX size={20} /> : localVolume < 50 ? <Volume1 size={20} /> : <Volume2 size={20} />}
              </button>
              <div className="flex-1 group/vol relative h-4 flex items-center">
                <input
                  type="range" min="0" max="150"
                  value={localVolume}
                  onMouseDown={() => setIsDraggingVolume(true)}
                  onMouseUp={() => {
                    setIsDraggingVolume(false);
                    sendCommand('volume', { volume: localVolume });
                  }}
                  onTouchEnd={() => {
                    setIsDraggingVolume(false);
                    sendCommand('volume', { volume: localVolume });
                  }}
                  onChange={(e) => setLocalVolume(parseInt(e.target.value))}
                  className="w-full h-0.5 bg-white/10 rounded-full appearance-none cursor-pointer relative z-10"
                />
                <div
                  className="absolute left-0 h-0.5 bg-primary pointer-events-none rounded-full"
                  style={{ width: `${(localVolume / 150) * 100}%` }}
                ></div>
              </div>
              <span className="text-[10px] font-black text-gray-500 w-8 font-['Orbitron']">{localVolume}%</span>
            </div>

            <button
              onClick={() => sendCommand('stop')}
              disabled={isNothingPlaying}
              className="flex items-center gap-2 text-[10px] font-black text-red-500 hover:text-red-400 transition-colors uppercase tracking-[0.3em] font-['Orbitron'] mt-6 opacity-60 hover:opacity-100"
            >
              <Square size={14} fill="currentColor" /> Disconnect Terminal
            </button>
          </div>
        </div>

        <div className="glass-card p-10 flex flex-col h-[700px]">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-sm font-black uppercase tracking-widest flex items-center gap-3">
              <ListMusic size={20} className="text-primary" /> MUSIC QUEUE ({musicState.queue?.length || 0})
            </h3>
            <button
              onClick={() => sendCommand('clear')}
              className="text-[10px] font-black text-gray-500 uppercase hover:text-primary transition-colors"
            >Wipe Queue</button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-4 custom-scrollbar pr-4">
            {musicState.queue && musicState.queue.length > 0 ? musicState.queue.map((track, i) => (
              <motion.div
                key={`${track.uri}-${i}`}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-4 p-4 bg-white/5 border border-white/5 hover:bg-white/10 transition-all cursor-pointer group"
              >
                <div className="w-12 h-12 bg-black flex-shrink-0 relative overflow-hidden rounded-sm">
                  <img src={track.thumbnail || 'https://cdn.discordapp.com/embed/avatars/0.png'} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" alt="queue thumbnail" />
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                    <Play size={16} className="text-primary" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[11px] font-black text-white uppercase truncate group-hover:text-primary transition-colors font-['Orbitron']">{track.title}</p>
                  <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider">{track.author} • {formatTime(track.length)}</p>
                </div>
                <button
                  onClick={() => sendCommand('remove', { index: i })}
                  className="text-gray-700 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
                >
                  <X size={14} />
                </button>
              </motion.div>
            )) : (
              <div className="h-full flex flex-col items-center justify-center text-gray-700 space-y-6">
                <Radio size={48} className="opacity-20 animate-pulse" />
                <p className="text-[10px] font-black uppercase tracking-[0.4em] opacity-40">Queue is Clear</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Debug Panel */}
      {debug && (
        <div className="fixed bottom-4 right-4 z-[100] p-6 bg-black border border-primary/40 text-[10px] font-black font-['Orbitron'] space-y-2 shadow-neon-sm">
          <p className="text-primary text-xs border-b border-primary/20 pb-2 mb-2">DIAGNOSTIC CORE</p>
          <div className="grid grid-cols-2 gap-x-8 gap-y-1">
            <span className="text-gray-500 uppercase">Context ID:</span>
            <span className="text-white">{guildId}</span>
            <span className="text-gray-500 uppercase">Selected VC:</span>
            <span className="text-white">{selectedChannel || 'None'}</span>
            <span className="text-gray-500 uppercase">Track Active:</span>
            <span className={musicState.currentTrack ? 'text-emerald-500' : 'text-red-500'}>{musicState.currentTrack ? 'YES' : 'NO'}</span>
            <span className="text-gray-500 uppercase">Paused:</span>
            <span className="text-white">{musicState.paused ? 'TRUE' : 'FALSE'}</span>
          </div>
          <button
            onClick={fetchMusicState}
            className="w-full mt-4 py-2 bg-primary/10 border border-primary/20 text-primary hover:bg-primary/20 transition-colors"
          >
            FORCE RE-SYNC
          </button>
        </div>
      )}
    </div>
  );
};

export default Music;
