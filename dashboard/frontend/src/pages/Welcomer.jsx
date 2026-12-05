import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { MessageSquare, Layout, Image as ImageIcon, Send, Save, Bell, Plus, X, Trash2, CheckCircle2, Zap, Layers, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { HexColorPicker } from 'react-colorful';

const Welcomer = () => {
  const { guildId } = useParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [lastFocused, setLastFocused] = useState({ type: 'main', field: 'message' });
  const [isPremium, setIsPremium] = useState(false);
  const [isPremiumLoaded, setIsPremiumLoaded] = useState(false);
  const pickerRef = useRef(null);

  const [activeSlot, setActiveSlot] = useState('1');
  const [roleTab, setRoleTab] = useState('all'); // all, humans, bots
  const defaultSlot = {
    enabled: false,
    type: 'SIMPLE',
    message: 'Welcome {user} to {server}!',
    channelId: '',
    autoRoles: { all: [], humans: [], bots: [] },
    embed: { title: '', description: '', footer: '', color: '#f9c314', thumbnail: 'user', image: '' },
    autodelete: 'Off'
  };

  const [pingRole, setPingRole] = useState('');
  const [slots, setSlots] = useState({
    '1': { ...defaultSlot },
    '2': { ...defaultSlot },
    '3': { ...defaultSlot },
    'dm': { ...defaultSlot, type: 'SIMPLE' },
    'leave': { ...defaultSlot, type: 'SIMPLE' }
  });

  const [channels, setChannels] = useState([]);
  const [roles, setRoles] = useState([]);
  const [guildInfo, setGuildInfo] = useState({ name: 'Blueshot Elite', memberCount: '1,337' });

  const currentSlot = slots[activeSlot] || defaultSlot;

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

    // Always load channels and roles first — these must never be blocked by other failures
    try {
      const [chanRes, roleRes] = await Promise.all([
        axios.get(`/api/guild/${guildId}/channels?type=text`),
        axios.get(`/api/guild/${guildId}/roles`)
      ]);
      setChannels(chanRes.data || []);
      setRoles((roleRes.data || []).filter(r => r.name !== '@everyone' && !r.managed));
    } catch (err) {
      console.error('[WELCOMER] Failed to load channels/roles:', err);
    }

    // Load guild info (non-critical)
    try {
      const guildRes = await axios.get(`/api/guild/${guildId}`);
      setGuildInfo(guildRes.data);
    } catch (err) {
      console.error('[WELCOMER] Failed to load guild info:', err);
    }

    // Load welcomer config (non-critical — guild might have no config yet)
    try {
      const confRes = await axios.get(`/api/guild/${guildId}/welcomer`);
      const savedData = confRes.data;

      if (savedData && savedData.slots) {
        const mergedSlots = {
          '1': { ...defaultSlot },
          '2': { ...defaultSlot },
          '3': { ...defaultSlot },
          'dm': { ...defaultSlot, type: 'SIMPLE' },
          'leave': { ...defaultSlot, type: 'SIMPLE' }
        };

        Object.keys(savedData.slots).forEach(id => {
          if (mergedSlots[id]) {
            const slotData = savedData.slots[id];
            // Extract data from discord bot format (slot.config[TYPE] or slot.data)
            let flatData = {};
            if (slotData.config && slotData.type && slotData.config[slotData.type]) {
              flatData = slotData.config[slotData.type];
            } else if (slotData.data && typeof slotData.data === 'object') {
              flatData = slotData.data;
            }
            mergedSlots[id] = {
              ...mergedSlots[id],
              ...slotData,
              message: slotData.message || flatData.message || mergedSlots[id].message,
              autoRoles: typeof slotData.autoRoles === 'object' && !Array.isArray(slotData.autoRoles)
                ? { ...mergedSlots[id].autoRoles, ...slotData.autoRoles }
                : (Array.isArray(slotData.autoRoles) ? { all: slotData.autoRoles, humans: [], bots: [] } : mergedSlots[id].autoRoles),
              embed: {
                ...mergedSlots[id].embed,
                ...(slotData.embed || {}),
                title: slotData.embed?.title || flatData.title || '',
                description: slotData.embed?.description || flatData.description || '',
                footer: slotData.embed?.footer || flatData.footer || '',
                color: slotData.embed?.color || flatData.color || '#f9c314',
                image: slotData.embed?.image || flatData.image || '',
                thumbnail: slotData.embed?.thumbnail || flatData.thumbnail || 'user'
              }
            };
          }
        });

        // Merge dm slot
        if (savedData.dm) {
          const dm = savedData.dm;
          let dmFlat = (dm.config && dm.type && dm.config[dm.type]) ? dm.config[dm.type] : (dm.data || {});
          mergedSlots['dm'] = { ...mergedSlots['dm'], ...dm, message: dm.message || dmFlat.message || '', embed: { ...mergedSlots['dm'].embed, ...(dm.embed || {}), title: dm.embed?.title || dmFlat.title || '', description: dm.embed?.description || dmFlat.description || '', footer: dm.embed?.footer || dmFlat.footer || '', color: dm.embed?.color || dmFlat.color || '#f9c314', image: dm.embed?.image || dmFlat.image || '', thumbnail: dm.embed?.thumbnail || dmFlat.thumbnail || 'user' } };
        }

        // Merge leave slot
        if (savedData.leave) {
          const lv = savedData.leave;
          let lvFlat = (lv.config && lv.type && lv.config[lv.type]) ? lv.config[lv.type] : (lv.data || {});
          mergedSlots['leave'] = { ...mergedSlots['leave'], ...lv, message: lv.message || lvFlat.message || '', embed: { ...mergedSlots['leave'].embed, ...(lv.embed || {}), title: lv.embed?.title || lvFlat.title || '', description: lv.embed?.description || lvFlat.description || '', footer: lv.embed?.footer || lvFlat.footer || '', color: lv.embed?.color || lvFlat.color || '#f9c314', image: lv.embed?.image || lvFlat.image || '', thumbnail: lv.embed?.thumbnail || lvFlat.thumbnail || 'user' } };
        }

        setSlots(mergedSlots);
        if (savedData.pingRole) setPingRole(savedData.pingRole);

      } else if (savedData && savedData.message) {
        // Legacy single-slot migration
        const autoRoles = Array.isArray(savedData.autoRoles)
          ? { all: savedData.autoRoles, humans: [], bots: [] }
          : (savedData.autoRoles || { all: [], humans: [], bots: [] });
        setSlots(prev => ({ ...prev, '1': { ...prev['1'], ...savedData, autoRoles, embed: { ...prev['1'].embed, ...(savedData.embed || {}) } } }));
      }
    } catch (err) {
      console.error('[WELCOMER] Failed to load welcomer config (guild may have no config yet):', err);
    }

    // Check premium status (non-critical)
    try {
      const premRes = await axios.get(`/api/premium/status/${guildId}`);
      setIsPremium(premRes.data.isPremium);
    } catch (e) {
      setIsPremium(false);
    } finally {
      setIsPremiumLoaded(true);
    }

    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Build a slot that works for both dashboard AND the bot's guildMemberAdd handler.
      // The bot's buildMessage() checks slot.data as a fallback, so we populate both.
      const buildSlotPayload = (slot) => ({
        ...slot,
        data: {
          message: slot.message,
          ...slot.embed
        }
      });
      const payload = {
        slots: { 
          '1': buildSlotPayload(slots['1']), 
          '2': buildSlotPayload(slots['2']), 
          '3': buildSlotPayload(slots['3']) 
        },
        dm: buildSlotPayload(slots['dm']),
        leave: buildSlotPayload(slots['leave']),
        pingRole: pingRole || null
      };
      await axios.post(`/api/guild/${guildId}/welcomer`, payload);
      setSuccess('Uplink synchronized successfully.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError('Failed to establish connection to database.');
      setTimeout(() => setError(''), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async () => {
    try {
      await axios.post(`/api/guild/${guildId}/welcomer/test`, currentSlot);
      setSuccess('Test message transmitted to Discord.');
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.response?.data?.error || 'Test uplink failed.');
      setTimeout(() => setError(''), 3000);
    }
  };

  const updateCurrentSlot = (field, value) => {
    setSlots({
      ...slots,
      [activeSlot]: { ...currentSlot, [field]: value }
    });
  };

  const updateEmbed = (field, value) => {
    setSlots({
      ...slots,
      [activeSlot]: {
        ...currentSlot,
        embed: { ...currentSlot.embed, [field]: value }
      }
    });
  };

  const addAutoRole = (roleId) => {
    if (!roleId) return;
    const currentRoles = currentSlot.autoRoles[roleTab] || [];
    if (currentRoles.includes(roleId)) return;

    updateCurrentSlot('autoRoles', {
      ...currentSlot.autoRoles,
      [roleTab]: [...currentRoles, roleId]
    });
  };

  const removeAutoRole = (roleId, category) => {
    const targetCategory = category || roleTab;
    updateCurrentSlot('autoRoles', {
      ...currentSlot.autoRoles,
      [targetCategory]: currentSlot.autoRoles[targetCategory].filter(id => id !== roleId)
    });
  };

  const insertTag = (tag) => {
    if (lastFocused.type === 'main') {
      updateCurrentSlot(lastFocused.field, currentSlot[lastFocused.field] + ' ' + tag);
    } else {
      updateEmbed(lastFocused.field, currentSlot.embed[lastFocused.field] + ' ' + tag);
    }
  };

  if (loading) return (
    <div className="h-[60vh] flex flex-col items-center justify-center gap-4">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
      <p className="text-[10px] font-black text-primary uppercase tracking-[0.5em] font-['Orbitron']">Accessing Welcomer Matrix</p>
    </div>
  );

  const messageTypes = [
    { id: 'SIMPLE', label: 'Simple Text', icon: MessageSquare },
    { id: 'EMBED', label: 'Rich Embed', icon: Layout },
    { id: 'CV2', label: 'CV2 Frame', icon: Zap }
  ];

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-['Orbitron'] tracking-[0.2em] mb-2 uppercase">
            Welcomer <span className="text-primary glow-text">Matrix</span>
          </h1>
          <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.3em] font-['Rajdhani'] opacity-60">Entry Protocols & Arrival Sequences</p>
        </div>

        <div className="flex items-center gap-4">
          <AnimatePresence>
            {success && (
              <motion.div
                initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
                className="flex items-center gap-2 px-4 py-2 bg-green-500/10 border border-green-500/20 text-green-500 text-[10px] font-black uppercase tracking-widest font-['Orbitron']"
              >
                <CheckCircle2 size={14} /> {success}
              </motion.div>
            )}
          </AnimatePresence>
          <button
            onClick={handleTest}
            disabled={activeSlot === 'dm'}
            className="flex items-center gap-2 px-6 py-4 bg-white/5 border border-white/10 text-white font-black uppercase tracking-[0.2em] text-[10px] hover:bg-white/10 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
          >
            <Send size={14} /> {activeSlot === 'dm' ? 'Test via Bot' : 'Test Matrix'}
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className={`btn-geometric btn-geometric-primary px-8 py-4 flex items-center gap-2 ${saving ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            <Save size={16} className={saving ? 'animate-pulse' : ''} />
            {saving ? 'Synchronizing...' : 'Save Matrix'}
          </button>
        </div>
      </div>

      {/* Slot Selector */}
      <div className="flex gap-4 flex-wrap">
        {[
          { id: '1', label: 'Welcome 1' },
          { id: '2', label: 'Welcome 2' },
          { id: '3', label: 'Welcome 3' },
          { id: 'dm', label: 'DM Welcome' },
          { id: 'leave', label: 'Goodbye' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveSlot(tab.id)}
            className={`flex-1 py-4 flex items-center justify-center gap-3 transition-all border min-w-[140px] ${activeSlot === tab.id ? 'bg-primary/5 border-primary text-primary shadow-neon-sm' : 'bg-[#0a0a0a] border-white/5 text-gray-500 hover:border-white/20'}`}
            style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
          >
            <Layers size={16} />
            <span className="text-[10px] font-black uppercase tracking-[0.2em] font-['Orbitron']">{tab.label}</span>
            {slots[tab.id]?.enabled && <div className="w-1.5 h-1.5 bg-primary animate-pulse" />}
          </button>
        ))}
      </div>

      {/* Global Ping Role Config */}
      <div className="flex items-center justify-between p-6 border border-white/5 bg-[#0a0a0a]" style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}>
        <div>
          <h3 className="text-sm font-black uppercase tracking-[0.2em] font-['Orbitron'] text-white">Global Ping Role</h3>
          <p className="text-[10px] text-gray-500 uppercase tracking-widest mt-1">Select a role to ping alongside welcome messages</p>
        </div>
        <select
          value={pingRole || ''}
          onChange={(e) => setPingRole(e.target.value)}
          className="bg-black/50 border border-white/10 p-3 text-[10px] font-black uppercase tracking-widest text-gray-300 outline-none hover:border-primary/50 transition-all cursor-pointer min-w-[250px]"
        >
          <option value="">No Ping Role</option>
          {roles.map(r => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 relative">
        {/* Premium Overlay for Slots 2 & 3 — only show AFTER premium status has been resolved */}
        {isPremiumLoaded && !isPremium && (activeSlot === '2' || activeSlot === '3') && (
          <div className="absolute inset-0 z-[40] backdrop-blur-md bg-black/40 flex items-center justify-center p-10 border border-primary/20" style={{ clipPath: 'polygon(30px 0, 100% 0, 100% calc(100% - 30px), calc(100% - 30px) 100%, 0 100%, 0 30px)' }}>
            <div className="max-w-md text-center space-y-6">
              <div className="w-20 h-20 bg-primary/10 flex items-center justify-center mx-auto shadow-neon border border-primary/20" style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}>
                <Zap className="text-primary fill-primary/20" size={32} />
              </div>
              <h2 className="text-2xl font-black uppercase tracking-widest font-['Orbitron'] text-white">Multi-Slot Matrix</h2>
              <p className="text-gray-400 font-bold text-xs uppercase tracking-widest leading-relaxed">
                Additional arrival sequences are reserved for <span className="text-primary">The Blueshot Premium</span> servers.
              </p>
              <a
                href="https://discord.gg/3HYkqmuVth"
                target="_blank"
                className="inline-block px-10 py-4 bg-primary text-black font-black uppercase tracking-widest text-[10px] font-['Orbitron'] shadow-neon hover:scale-105 transition-all"
                style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
              >
                Upgrade Slot Matrix
              </a>
            </div>
          </div>
        )}
        <div className="lg:col-span-2 space-y-6">
          {/* Type Selector */}
          <div className="grid grid-cols-3 gap-4">
            {messageTypes.map(type => (
              <button
                key={type.id}
                onClick={() => updateCurrentSlot('type', type.id)}
                className={`p-6 border flex flex-col items-center gap-4 transition-all ${currentSlot.type === type.id ? 'bg-primary/5 border-primary shadow-neon-sm text-primary' : 'bg-[#0a0a0a] border-white/5 text-gray-500 hover:border-white/20'}`}
                style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
              >
                <type.icon size={24} />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] font-['Orbitron']">{type.label}</span>
              </button>
            ))}
          </div>

          {/* Main Config */}
          <div className="glass-card p-10 space-y-10 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5">
              <MessageSquare size={120} />
            </div>

            <div className="flex items-center justify-between relative z-10">
              <div className="space-y-1">
                <h3 className="text-lg font-black uppercase tracking-widest font-['Orbitron']">
                  Enable {activeSlot === 'dm' ? 'DM Welcome' : activeSlot === 'leave' ? 'Goodbye' : `Welcome ${activeSlot}`}
                </h3>
                <p className="text-gray-500 font-bold text-[10px] uppercase tracking-widest">Should this {activeSlot === 'leave' ? 'departure' : 'arrival'} sequence trigger?</p>
              </div>
              <button
                onClick={() => updateCurrentSlot('enabled', !currentSlot.enabled)}
                className={`w-16 h-8 p-1 transition-all duration-500 flex-shrink-0 border-2 relative ${currentSlot.enabled ? 'border-primary shadow-[0_0_15px_rgba(0,255,255,0.3)] bg-primary/5' : 'border-white/10 bg-white/5'}`}
              >
                <motion.div
                  animate={{ x: currentSlot.enabled ? 30 : 0 }}
                  transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  className={`h-full w-6 shadow-[0_0_10px_rgba(0,255,255,0.5)] ${currentSlot.enabled ? 'bg-primary' : 'bg-gray-700'}`}
                />
              </button>
            </div>

            <div className="space-y-4 relative z-10">
              <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 font-['Orbitron']">Message Content</h3>
              <div className="relative">
                <textarea
                  value={currentSlot.message}
                  onChange={(e) => updateCurrentSlot('message', e.target.value)}
                  onFocus={() => setLastFocused({ type: 'main', field: 'message' })}
                  className="w-full h-24 bg-[#080808] border border-white/5 p-6 text-sm font-medium outline-none focus:border-primary/40 transition-all resize-none font-['Rajdhani']"
                  style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
                  placeholder="The main text message..."
                />
              </div>

              {currentSlot.type !== 'SIMPLE' && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
                  className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-white/5"
                >
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-600">Title</label>
                    <input
                      type="text" value={currentSlot.embed?.title || ''}
                      onChange={(e) => updateEmbed('title', e.target.value)}
                      onFocus={() => setLastFocused({ type: 'embed', field: 'title' })}
                      className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                    />
                  </div>
                  <div className="space-y-2 relative">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-600">Accent Color (Hex or 'NONE')</label>
                    <div className="flex gap-2">
                      <div
                        onClick={() => setShowPicker(!showPicker)}
                        className="w-10 h-10 border border-white/10 cursor-pointer hover:border-primary/50 transition-all flex items-center justify-center relative group"
                        style={{ backgroundColor: (currentSlot.embed?.color || '#f9c314').toLowerCase() === 'none' ? 'transparent' : (currentSlot.embed?.color || '#f9c314') }}
                      >
                        {(currentSlot.embed?.color || '#f9c314').toLowerCase() === 'none' && <div className="w-full h-full flex items-center justify-center text-[8px] font-black text-gray-600">NONE</div>}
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
                              color={(currentSlot.embed?.color || '#f9c314').startsWith('#') ? currentSlot.embed.color : '#f9c314'}
                              onChange={(color) => updateEmbed('color', color.toUpperCase())}
                            />
                            <div className="mt-3 flex items-center justify-between">
                              <span className="text-[10px] font-black text-primary uppercase font-['Orbitron']">{currentSlot.embed?.color || '#f9c314'}</span>
                              <button onClick={() => updateEmbed('color', 'NONE')} className="text-[9px] font-black text-gray-500 hover:text-white uppercase transition-colors">Clear</button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <input
                        type="text" value={currentSlot.embed?.color || ''} onChange={(e) => updateEmbed('color', e.target.value)}
                        className="flex-1 bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                        placeholder="#00FFFF or NONE"
                      />
                    </div>
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-600">Main Image URL (Large)</label>
                    <input
                      type="text" value={currentSlot.embed?.image || ''} onChange={(e) => updateEmbed('image', e.target.value)}
                      className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                      placeholder="https://example.com/banner.png"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-600">Description / Embed Body</label>
                    <textarea
                      value={currentSlot.embed?.description || ''}
                      onChange={(e) => updateEmbed('description', e.target.value)}
                      onFocus={() => setLastFocused({ type: 'embed', field: 'description' })}
                      className="w-full h-32 bg-[#080808] border border-white/10 p-4 text-xs font-bold text-white outline-none focus:border-primary/30 resize-none font-['Rajdhani']"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-600">Footer Text</label>
                    <input
                      type="text" value={currentSlot.embed?.footer || ''} onChange={(e) => updateEmbed('footer', e.target.value)}
                      onFocus={() => setLastFocused({ type: 'embed', field: 'footer' })}
                      className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none focus:border-primary/30"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-600">Thumbnail Source</label>
                    <select
                      value={currentSlot.embed?.thumbnail || 'user'} onChange={(e) => updateEmbed('thumbnail', e.target.value)}
                      className="w-full bg-[#080808] border border-white/10 p-3 text-xs font-bold text-white outline-none"
                    >
                      <option value="user">User Avatar</option>
                      <option value="server">Server Icon</option>
                      <option value="none">Disabled</option>
                    </select>
                  </div>
                </motion.div>
              )}

              <div className="flex flex-wrap gap-2 pt-4">
                {['{user}', '{server}', '{memberCount}', '{mention}'].map(tag => (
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

          {/* Embed Preview */}
          <div className="glass-card p-10 bg-[#080808] border-primary/20">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xs font-black uppercase tracking-widest text-gray-500 font-['Orbitron']">Live Preview</h3>
              <span className="text-[10px] font-bold text-primary/40 uppercase tracking-[0.2em]">{currentSlot.type} Mode Emulator</span>
            </div>

            <div className={`bg-[#0f0f0f] border-l-4 overflow-hidden shadow-2xl animate-in slide-in-from-left-4 duration-500`} style={{ borderColor: currentSlot.type === 'SIMPLE' ? 'transparent' : currentSlot.embed.color }}>
              <div className="p-6 space-y-4">
                <div className="flex items-start gap-4">
                  <div
                    className="w-10 h-10 bg-primary/10 flex items-center justify-center flex-shrink-0"
                    style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
                  >
                    <Send size={18} className="text-primary opacity-50" />
                  </div>
                  <div className="space-y-1 flex-1">
                    <p className="text-sm font-black font-['Orbitron'] text-white">The Blueshot <span className="ml-1 px-1.5 py-0.5 bg-primary text-black text-[8px] uppercase font-black tracking-tighter">Bot</span> <span className="text-gray-600 text-[10px] font-bold ml-2">Today at 12:00 PM</span></p>

                    {currentSlot.message && (
                      <p className="text-xs text-gray-300 font-medium font-['Rajdhani'] leading-relaxed whitespace-pre-wrap mb-4">
                        {currentSlot.message
                          .replace(/{user}/g, 'Blueshot_User')
                          .replace(/{server}/g, 'Blueshot Elite')
                          .replace(/{memberCount}/g, '1,337')
                          .replace(/{mention}/g, '@Blueshot_User')
                        }
                      </p>
                    )}

                    {currentSlot.type !== 'SIMPLE' && (
                      <div className={`mt-2 p-4 border border-white/5 bg-black/40 max-w-[432px] ${currentSlot.type === 'CV2' ? 'rounded-none border-l-4' : 'rounded-md shadow-lg'}`} style={{ borderLeftColor: currentSlot.embed.color }}>
                        <div className="flex justify-between gap-4">
                          <div className="space-y-2">
                            {currentSlot.embed.title && <h4 className="text-[13px] font-black text-white tracking-wider">
                              {currentSlot.embed.title
                                .replace(/{user}/gi, 'Blueshot_User')
                                .replace(/{server}/gi, guildInfo.name)
                                .replace(/{memberCount}/gi, guildInfo.memberCount)
                              }
                            </h4>}
                            {currentSlot.embed.description && <p className="text-[12px] text-gray-400 font-medium leading-relaxed whitespace-pre-wrap">
                              {currentSlot.embed.description
                                .replace(/{user}/gi, 'Blueshot_User')
                                .replace(/{server}/gi, guildInfo.name)
                                .replace(/{memberCount}/gi, guildInfo.memberCount)
                                .replace(/{mention}/gi, '@Blueshot_User')
                              }
                            </p>}
                          </div>
                          {currentSlot.embed.thumbnail !== 'none' && (
                            <div className="w-16 h-16 bg-white/5 flex-shrink-0">
                              <img src={currentSlot.embed.thumbnail === 'user' ? 'https://api.dicebear.com/7.x/avataaars/svg?seed=Blueshot' : 'https://cdn.discordapp.com/embed/avatars/0.png'} className="w-full h-full object-cover opacity-50" />
                            </div>
                          )}
                        </div>
                        {currentSlot.embed.image && (
                          <div className="mt-4 w-full h-48 bg-white/5 overflow-hidden border border-white/10">
                            <img src={currentSlot.embed.image} className="w-full h-full object-cover opacity-60" onError={(e) => e.target.style.display = 'none'} />
                          </div>
                        )}
                        {currentSlot.embed?.footer && <p className="mt-4 pt-4 border-t border-white/5 text-[10px] font-black text-gray-600 tracking-[0.2em]">
                          {currentSlot.embed.footer
                            .replace(/{user}/gi, 'Blueshot_User')
                            .replace(/{server}/gi, 'Blueshot Elite')
                            .replace(/{memberCount}/gi, '1,337')
                          } • Today at 12:00 PM</p>}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-6">
          {activeSlot !== 'dm' && (
            <div className="glass-card p-8">
              <h3 className="text-lg font-black uppercase tracking-widest mb-6 font-['Orbitron'] flex items-center gap-3">
                <Layout size={20} className="text-primary" /> Target Channel
              </h3>
            <select
              value={currentSlot.channelId}
              onChange={(e) => updateCurrentSlot('channelId', e.target.value)}
              className="w-full bg-[#0a0a0a] border border-white/10 p-4 text-[10px] font-black text-white uppercase tracking-[0.2em] outline-none font-['Orbitron'] appearance-none focus:border-primary/50 transition-colors"
              style={{ backgroundImage: 'linear-gradient(45deg, transparent 50%, gray 50%), linear-gradient(135deg, gray 50%, transparent 50%)', backgroundPosition: 'calc(100% - 20px) calc(1em + 2px), calc(100% - 15px) calc(1em + 2px)', backgroundSize: '5px 5px, 5px 5px', backgroundRepeat: 'no-repeat' }}
            >
              <option value="" className="bg-[#050505]">Select Destination</option>
              {channels.map(c => (
                <option key={c.id} value={c.id} className="bg-[#050505]">#{c.name}</option>
              ))}
            </select>
            
            {activeSlot !== 'leave' && (
              <div className="space-y-6 mt-10 pt-8 border-t border-white/5 relative">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-widest text-primary flex items-center gap-2 font-['Orbitron']">
                  <Bell size={14} className="animate-pulse" /> Auto-delete sequence
                </label>
                <span className="text-[8px] font-bold text-gray-600 uppercase tracking-widest">Protocol 042-DEL</span>
              </div>

              <div className="relative group">
                <input
                  type="text"
                  value={currentSlot.autodelete}
                  onChange={(e) => updateCurrentSlot('autodelete', e.target.value)}
                  placeholder="Example: 5s, 10m, 1h..."
                  className="w-full bg-[#050505] border border-white/10 p-4 text-base font-black text-white uppercase tracking-[0.3em] outline-none font-['Orbitron'] focus:border-primary/50 focus:shadow-[0_0_20px_rgba(0,255,255,0.1)] transition-all"
                  style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
                />
                <div className="absolute right-6 top-1/2 -translate-y-1/2 opacity-20 group-focus-within:opacity-100 transition-opacity">
                  <div className="w-2 h-2 bg-primary animate-ping" />
                </div>
              </div>

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Disable', value: 'Off' },
                  { label: '5 Seconds', value: '5s' },
                  { label: '1 Minute', value: '1m' },
                  { label: '10 Minutes', value: '10m' }
                ].map(preset => (
                  <button
                    key={preset.value}
                    onClick={() => updateCurrentSlot('autodelete', preset.value)}
                    className="px-4 py-2 bg-white/5 border border-white/5 text-[9px] font-black text-gray-400 hover:text-primary hover:border-primary/30 transition-all uppercase font-['Orbitron']"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="p-4 bg-black/40 border-l-2 border-primary/30 space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-1 h-1 bg-primary" />
                  <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">Format: [Number][Unit]</p>
                </div>
                <p className="text-[9px] text-white/60 font-black uppercase tracking-widest font-['Orbitron'] pl-3">
                  s <span className="text-gray-700">|</span> m <span className="text-gray-700">|</span> h <span className="text-gray-700">|</span> d
                </p>
              </div>

              <p className="text-[8px] text-gray-600 font-bold uppercase tracking-[0.2em] italic">Note: Message will be purged automatically after the duration expires.</p>
            </div>
            )}
          </div>
          )}

          {activeSlot !== 'dm' && activeSlot !== 'leave' && (
          <div className="glass-card p-8 space-y-6">
            <h3 className="text-lg font-black uppercase tracking-widest flex items-center gap-3 font-['Orbitron']">
              <Bell size={20} className="text-primary" /> Auto Roles
            </h3>

            {/* Role Tabs */}
            <div className="flex border-b border-white/5">
              {['all', 'humans', 'bots'].map(tab => (
                <button
                  key={tab}
                  onClick={() => setRoleTab(tab)}
                  className={`flex-1 pb-3 text-[9px] font-black uppercase tracking-[0.2em] transition-all relative ${roleTab === tab ? 'text-primary' : 'text-gray-600'}`}
                >
                  {tab}
                  {roleTab === tab && <motion.div layoutId="roleTab" className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary shadow-neon-sm" />}
                </button>
              ))}
            </div>

            <div className="space-y-3">
              <AnimatePresence mode='popLayout'>
                {(currentSlot.autoRoles[roleTab] || []).map(roleId => {
                  const role = roles.find(r => r.id === roleId);
                  return (
                    <motion.div
                      key={`${roleTab}-${roleId}`}
                      initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}
                      className="flex items-center justify-between p-3 bg-white/5 border border-white/5 group hover:border-primary/20 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-primary/40 group-hover:bg-primary transition-colors" />
                        <span className="text-[10px] font-black text-white uppercase tracking-wider">{role?.name || 'Unknown Role'}</span>
                      </div>
                      <button onClick={() => removeAutoRole(roleId)} className="text-gray-600 hover:text-red-500 transition-colors">
                        <Trash2 size={14} />
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>

              <div className="pt-4 border-t border-white/5">
                <select
                  onChange={(e) => {
                    if (e.target.value) {
                      addAutoRole(e.target.value);
                      e.target.value = "";
                    }
                  }}
                  className="w-full bg-white/5 border border-white/5 p-3 text-[9px] font-black uppercase tracking-widest text-gray-400 outline-none hover:border-white/20 transition-all cursor-pointer"
                >
                  <option value="">+ Add {roleTab} Role</option>
                  {roles.filter(r => !(currentSlot.autoRoles[roleTab] || []).includes(r.id)).map(r => (
                    <option key={r.id} value={r.id} className="bg-[#050505]">{r.name}</option>
                  ))}
                </select>
              </div>
            </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Welcomer;
