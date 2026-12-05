import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { Layout, Image as ImageIcon, Send, Save, Plus, X, Trash2, CheckCircle2, Zap, Layers, MessageSquare, User, Hash } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { HexColorPicker } from 'react-colorful';

const EmbedPage = () => {
  const { guildId } = useParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [posting, setPosting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [lastFocused, setLastFocused] = useState('description');
  const pickerRef = useRef(null);

  const [settings, setSettings] = useState({
    mode: 'Embed',
    channelId: '',
    config: {
      Embed: {
        content: '',
        title: '',
        description: '',
        color: '#00ffff',
        footer: '',
        author: '',
        thumbnail: '',
        image: '',
        imageSize: 'Big'
      },
      CV2: {
        content: '',
        title: '',
        description: '',
        color: '#00ffff',
        footer: '',
        author: '',
        thumbnail: '',
        image: '',
        imageSize: 'Big'
      }
    }
  });

  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [guildInfo, setGuildInfo] = useState({ name: 'Blueshot Elite', memberCount: '1,337' });

  const currentMode = settings.mode || 'Embed';
  const currentData = settings.config[currentMode] || {};

  useEffect(() => {
    fetchData();
  }, [guildId]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (pickerRef.current && !pickerRef.current.contains(event.target)) {
        setShowPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [confRes, chanRes, roleRes, guildRes] = await Promise.all([
        axios.get(`/api/guild/${guildId}/embed`),
        axios.get(`/api/guild/${guildId}/channels?type=text`),
        axios.get(`/api/guild/${guildId}/roles`),
        axios.get(`/api/guild/${guildId}`)
      ]);

      if (confRes.data) {
        setSettings(confRes.data);
      }
      setChannels(chanRes.data);
      setRoles(roleRes.data);
      setGuildInfo(guildRes.data);
    } catch (err) {
      console.error('Failed to fetch embed data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.post(`/api/guild/${guildId}/embed`, settings);
      setSuccess('Configuration synchronized.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to save configuration.');
      setTimeout(() => setError(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handlePost = async () => {
    if (!settings.channelId) {
      setError('Please select a target channel.');
      setTimeout(() => setError(''), 3000);
      return;
    }

    setPosting(true);
    try {
      await axios.post(`/api/guild/${guildId}/embed/post`, settings);
      setSuccess('Embed deployed successfully.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Deployment failed.');
      setTimeout(() => setError(''), 3000);
    } finally {
      setPosting(false);
    }
  };

  const updateMode = (mode) => {
    setSettings({ ...settings, mode });
  };

  const updateChannel = (channelId) => {
    setSettings({ ...settings, channelId });
  };

  const updateDataField = (field, value) => {
    setSettings({
      ...settings,
      config: {
        ...settings.config,
        [currentMode]: {
          ...currentData,
          [field]: value
        }
      }
    });
  };

  const insertTag = (tag) => {
    const currentValue = currentData[lastFocused] || '';
    updateDataField(lastFocused, currentValue + ' ' + tag);
  };

  const renderDiscordContent = (text) => {
    if (!text) return null;

    // 1. Resolve variables
    let resolved = text
      .replace(/{user}/gi, 'Blueshot_User')
      .replace(/{server}/gi, guildInfo.name)
      .replace(/{server_icon}/gi, guildInfo.icon ? `https://cdn.discordapp.com/icons/${guildId}/${guildInfo.icon}.png` : 'https://cdn.discordapp.com/embed/avatars/0.png')
      .replace(/{member_count}/gi, guildInfo.memberCount)
      .replace(/{bot_avatar}/gi, 'https://cdn.discordapp.com/embed/avatars/0.png');

    // 2. Process Line by Line (for Headers)
    const lines = resolved.split('\n');

    return lines.map((line, lineIdx) => {
      let isH1 = line.startsWith('# ');
      let isH2 = line.startsWith('## ');
      let isH3 = line.startsWith('### ');

      let content = line;
      if (isH1) content = line.slice(2);
      else if (isH2) content = line.slice(3);
      else if (isH3) content = line.slice(4);

      // 3. Process Mentions and Emojis within the line
      const parts = content.split(/(<(?:a?:\w+:\d+|@&?\d+|#\d+)>)/g);
      const renderedParts = parts.map((part, partIdx) => {
        // Emojis
        const emojiMatch = part.match(/<(a?):(\w+):(\d+)>/);
        if (emojiMatch) {
          const [_, animated, name, id] = emojiMatch;
          return <img key={`${lineIdx}-${partIdx}`} src={`https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}`} alt={name} className="inline-block w-[1.375em] h-[1.375em] align-bottom mx-[0.1rem]" />;
        }

        // Roles
        const roleMatch = part.match(/<@&(\d+)>/);
        if (roleMatch) {
          const roleId = roleMatch[1];
          const role = roles.find(r => r.id === roleId);
          const color = role?.color ? `#${role.color.toString(16).padStart(6, '0')}` : '#c9cdf5';
          return (
            <span key={`${lineIdx}-${partIdx}`} className="px-[2px] py-[1px] rounded-[3px] font-bold inline-flex items-center gap-1 bg-[#5865f2]/20 text-[#c9cdf5] hover:bg-[#5865f2] hover:text-white transition-colors cursor-pointer" style={{ color: role?.color ? color : undefined }}>
              @{role?.name || 'deleted-role'}
            </span>
          );
        }

        // Channels
        const channelMatch = part.match(/<#(\d+)>/);
        if (channelMatch) {
          const channel = channels.find(c => c.id === channelMatch[1]);
          return (
            <span key={`${lineIdx}-${partIdx}`} className="px-[2px] py-[1px] rounded-[3px] font-bold inline-flex items-center gap-1 bg-[#5865f2]/20 text-[#c9cdf5] hover:bg-[#5865f2] hover:text-white transition-colors cursor-pointer">
              #{channel?.name || 'deleted-channel'}
            </span>
          );
        }

        // Users
        const userMatch = part.match(/<@!?(\d+)>/);
        if (userMatch) return <span key={`${lineIdx}-${partIdx}`} className="px-[2px] py-[1px] rounded-[3px] font-bold inline-flex items-center gap-1 bg-[#5865f2]/20 text-[#c9cdf5] hover:bg-[#5865f2] hover:text-white transition-colors cursor-pointer">@Blueshot_User</span>;

        // Inline Markdown (Simple Regex)
        let inline = part
          .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
          .replace(/\*(.*?)\*/g, '<em>$1</em>')
          .replace(/__(.*?)__/g, '<u>$1</u>')
          .replace(/~~(.*?)~~/g, '<del>$1</del>')
          .replace(/`(.*?)`/g, '<code class="bg-white/10 px-1 rounded text-pink-400 font-mono">$1</code>');

        return <span key={`${lineIdx}-${partIdx}`} dangerouslySetInnerHTML={{ __html: inline }} />;
      });

      if (isH1) return <h1 key={lineIdx} className="text-xl font-bold border-b border-white/5 pb-1 mb-2">{renderedParts}</h1>;
      if (isH2) return <h2 key={lineIdx} className="text-lg font-bold mb-1">{renderedParts}</h2>;
      if (isH3) return <h3 key={lineIdx} className="text-sm font-bold uppercase tracking-tight mb-1">{renderedParts}</h3>;

      return <div key={lineIdx} className="min-h-[1.2em]">{renderedParts}</div>;
    });
  };

  if (loading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin shadow-neon"></div>
      <p className="text-[10px] font-black text-primary uppercase tracking-[0.5em] font-['Orbitron']">Initializing Embed Architect</p>
    </div>
  );

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-['Orbitron'] tracking-[0.2em] mb-2 uppercase text-white">
            Embed <span className="text-primary glow-text">Architect</span>
          </h1>
          <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.3em] font-['Rajdhani'] opacity-60">Construct & Deploy Rich Media Modules</p>
        </div>

        <div className="flex items-center gap-4">
          <AnimatePresence>
            {(success || error) && (
              <motion.div
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                className={`flex items-center gap-2 px-4 py-2 border text-[10px] font-black uppercase tracking-widest font-['Orbitron'] ${success ? 'bg-green-500/10 border-green-500/20 text-green-500' : 'bg-red-500/10 border-red-500/20 text-red-500'}`}
              >
                {success ? <CheckCircle2 size={14} /> : <X size={14} />} {success || error}
              </motion.div>
            )}
          </AnimatePresence>
          <button
            onClick={handlePost}
            disabled={posting}
            className={`flex items-center gap-2 px-6 py-4 bg-white/5 border border-white/10 text-white font-black uppercase tracking-[0.2em] text-[10px] hover:bg-white/10 transition-all ${posting ? 'opacity-50 cursor-not-allowed' : ''}`}
            style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
          >
            <Send size={14} className={posting ? 'animate-pulse' : ''} /> {posting ? 'Deploying...' : 'Deploy Embed'}
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className={`btn-geometric btn-geometric-primary px-8 py-4 flex items-center gap-2 ${saving ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Save size={16} className={saving ? 'animate-pulse' : ''} />
            {saving ? 'Saving...' : 'Save Draft'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-4">
          {/* Mode Selector */}
          <div className="grid grid-cols-2 gap-4">
            {[
              { id: 'Embed', label: 'Classic Embed', icon: Layout },
              { id: 'CV2', label: 'Components V2', icon: Zap }
            ].map(mode => (
              <button
                key={mode.id}
                onClick={() => updateMode(mode.id)}
                className={`p-6 border flex flex-col items-center gap-4 transition-all ${currentMode === mode.id ? 'bg-primary/5 border-primary shadow-neon-sm text-primary' : 'bg-[#0a0a0a] border-white/5 text-gray-500 hover:border-white/20'}`}
                style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
              >
                <mode.icon size={24} />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] font-['Orbitron']">{mode.label}</span>
              </button>
            ))}
          </div>

          {/* Config Panel */}
          <div className="glass-card p-6 space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5">
              <Layout size={120} />
            </div>

            <div className="space-y-6 relative z-10">
              {/* Message Content */}
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 font-['Orbitron']">External Message Content</h3>
                <textarea
                  value={currentData.content || ''}
                  onChange={(e) => updateDataField('content', e.target.value)}
                  onFocus={() => setLastFocused('content')}
                  className="w-full h-20 bg-[#080808] border border-white/5 p-4 text-sm font-medium outline-none focus:border-primary/40 transition-all resize-none font-['Rajdhani'] text-white"
                  style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
                  placeholder="Text that appears outside the embed..."
                />
              </div>

              {/* Embed Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/5">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 font-['Orbitron']">Title</label>
                  <input
                    type="text" value={currentData.title || ''}
                    onChange={(e) => updateDataField('title', e.target.value)}
                    onFocus={() => setLastFocused('title')}
                    className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                    placeholder="Embed Title"
                  />
                </div>

                <div className="space-y-2 relative">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 font-['Orbitron']">Accent Color</label>
                  <div className="flex gap-2">
                    <div
                      onClick={() => setShowPicker(!showPicker)}
                      className="w-10 h-10 border border-white/10 cursor-pointer hover:border-primary/50 transition-all flex items-center justify-center relative group"
                      style={{ backgroundColor: (currentData.color || '#00ffff').toLowerCase() === 'none' ? 'transparent' : (currentData.color || '#00ffff') }}
                    >
                      {(currentData.color || '#00ffff').toLowerCase() === 'none' && <div className="w-full h-full flex items-center justify-center text-[8px] font-black text-gray-600">NONE</div>}
                      <div className="absolute inset-0 bg-primary/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <Plus size={12} className="text-primary" />
                      </div>
                    </div>

                    <AnimatePresence>
                      {showPicker && (
                        <motion.div
                          ref={pickerRef}
                          initial={{ opacity: 0, scale: 0.95, y: 10 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: 10 }}
                          className="absolute z-[100] bottom-full mb-4 left-0 p-4 bg-[#0a0a0a] border border-white/10 shadow-2xl"
                          style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
                        >
                          <HexColorPicker
                            color={(currentData.color || '#00ffff').startsWith('#') ? currentData.color : '#00ffff'}
                            onChange={(color) => updateDataField('color', color.toUpperCase())}
                          />
                          <div className="mt-3 flex items-center justify-between">
                            <span className="text-[10px] font-black text-primary uppercase font-['Orbitron']">{currentData.color || '#00ffff'}</span>
                            <button onClick={() => updateDataField('color', 'NONE')} className="text-[9px] font-black text-gray-500 hover:text-white uppercase transition-colors">Clear</button>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <input
                      type="text" value={currentData.color || ''} onChange={(e) => updateDataField('color', e.target.value)}
                      className="flex-1 bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                      placeholder="#HEX or NONE"
                    />
                  </div>
                </div>

                <div className="md:col-span-2 space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 font-['Orbitron']">Description / Main Content</label>
                  <textarea
                    value={currentData.description || ''}
                    onChange={(e) => updateDataField('description', e.target.value)}
                    onFocus={() => setLastFocused('description')}
                    className="w-full h-48 bg-[#080808] border border-white/10 p-4 text-xs font-medium text-white outline-none focus:border-primary/30 resize-none font-['Rajdhani']"
                    placeholder="The core text of your embed..."
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 font-['Orbitron']">Author Text</label>
                  <input
                    type="text" value={currentData.author || ''} onChange={(e) => updateDataField('author', e.target.value)}
                    onFocus={() => setLastFocused('author')}
                    className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                    placeholder="Author name"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 font-['Orbitron']">Footer Text</label>
                  <input
                    type="text" value={currentData.footer || ''} onChange={(e) => updateDataField('footer', e.target.value)}
                    onFocus={() => setLastFocused('footer')}
                    className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                    placeholder="Footer text"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 font-['Orbitron']">Thumbnail URL</label>
                  <input
                    type="text" value={currentData.thumbnail || ''} onChange={(e) => updateDataField('thumbnail', e.target.value)}
                    className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                    placeholder="https://.../icon.png"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-600 font-['Orbitron']">Large Image URL</label>
                  <input
                    type="text" value={currentData.image || ''} onChange={(e) => updateDataField('image', e.target.value)}
                    className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                    placeholder="https://.../banner.png"
                  />
                </div>
              </div>
            </div>

            {/* Tag Selector */}
            <div className="flex flex-wrap gap-2 pt-4 border-t border-white/5">
              {['{user}', '{user.tag}', '{user.name}', '{user.id}', '{server}', '{server_icon}', '{member_count}'].map(tag => (
                <button
                  key={tag}
                  onClick={() => insertTag(tag)}
                  className="px-3 py-1 bg-white/5 border border-white/5 text-[10px] font-black text-primary hover:bg-primary/10 transition-colors uppercase font-['Orbitron']"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sidebar / Preview */}
      <div className="lg:col-span-5 space-y-6 lg:sticky lg:top-4 h-fit">
        <div className="glass-card p-8">
          <h3 className="text-lg font-black uppercase tracking-widest mb-6 font-['Orbitron'] flex items-center gap-3 text-white">
            <Hash size={20} className="text-primary" /> Destination
          </h3>
          <select
            value={settings.channelId}
            onChange={(e) => updateChannel(e.target.value)}
            className="w-full bg-[#0a0a0a] border border-white/10 p-4 text-[10px] font-black text-white uppercase tracking-[0.2em] outline-none font-['Orbitron'] appearance-none focus:border-primary/50 transition-colors"
            style={{ backgroundImage: 'linear-gradient(45deg, transparent 50%, gray 50%), linear-gradient(135deg, gray 50%, transparent 50%)', backgroundPosition: 'calc(100% - 20px) calc(1em + 2px), calc(100% - 15px) calc(1em + 2px)', backgroundSize: '5px 5px, 5px 5px', backgroundRepeat: 'no-repeat' }}
          >
            <option value="" className="bg-[#050505]">Select Channel</option>
            {channels.map(c => (
              <option key={c.id} value={c.id} className="bg-[#050505]">#{c.name}</option>
            ))}
          </select>
        </div>

        <div className="glass-card p-8 bg-[#080808] border-primary/20">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 font-['Orbitron']">Live Preview</h3>
            <span className="text-[10px] font-bold text-primary/40 uppercase tracking-[0.2em]">{currentMode} Emulator</span>
          </div>

          <div className="space-y-4">
            {currentData.content && (
              <p className="text-xs text-gray-300 font-medium font-['Rajdhani'] leading-relaxed whitespace-pre-wrap px-1">
                {renderDiscordContent(currentData.content)}
              </p>
            )}

            <div className={`bg-[#0f0f0f] border-l-4 overflow-hidden shadow-2xl`} style={{ borderColor: (currentData.color || '#00ffff').toLowerCase() === 'none' ? 'transparent' : (currentData.color || '#00ffff') }}>
              <div className="p-4 space-y-2">
                {currentData.author && (
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-bold text-white">{renderDiscordContent(currentData.author)}</span>
                  </div>
                )}

                {currentData.title && (
                  <h4 className="text-[14px] font-black text-white tracking-wide">
                    {renderDiscordContent(currentData.title)}
                  </h4>
                )}

                <div className="flex justify-between gap-4">
                  <div className="flex-1">
                    {currentData.description && (
                      <p className="text-[12px] text-gray-400 font-medium leading-relaxed whitespace-pre-wrap">
                        {renderDiscordContent(currentData.description)}
                      </p>
                    )}
                  </div>
                  {currentData.thumbnail && (
                    <div className="w-16 h-16 bg-white/5 flex-shrink-0 border border-white/5">
                      <img src={currentData.thumbnail} className="w-full h-full object-cover" onError={(e) => e.target.style.display = 'none'} />
                    </div>
                  )}
                </div>

                {currentData.image && (
                  <div className={`mt-4 w-full bg-white/5 overflow-hidden border border-white/10 transition-all duration-500 ${currentData.imageSize === 'Medium' ? 'h-32' : 'h-60'}`}>
                    <img src={currentData.image} className="w-full h-full object-cover" onError={(e) => e.target.style.display = 'none'} />
                  </div>
                )}

                {currentData.footer && (
                  <p className="mt-4 pt-2 border-t border-white/5 text-[9px] font-black text-gray-600 tracking-widest uppercase font-['Orbitron']">
                    {renderDiscordContent(currentData.footer)}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="mt-8 pt-8 border-t border-white/5 opacity-40">
            <p className="text-[8px] font-black uppercase tracking-[0.4em] text-center">Architectural System v2.1.0 // Blueshot Core</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EmbedPage;
