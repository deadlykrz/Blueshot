import React, { useState, useEffect } from 'react';
import {
  Shield, Zap, Save, Power, RotateCcw, CheckCircle2,
  AlertTriangle, Users, History, Search, Trash2, UserPlus, 
  Clock, Gavel, Layout, MessageSquare, Hash, Settings as SettingsIcon,
  ShieldAlert, Ban, Info, AlertCircle, ChevronRight, ShieldCheck
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';

const Toggle = ({ enabled, onChange, label, description, disabled }) => (
  <div className={`flex items-center justify-between p-6 glass-card border-white/5 transition-all group ${disabled ? 'opacity-50 grayscale pointer-events-none' : 'hover:bg-white/5 hover:border-primary/20'}`}>
    <div className="space-y-1">
      <h4 className="text-[11px] font-black uppercase tracking-widest text-white group-hover:text-primary transition-colors font-['Orbitron']">{label}</h4>
      <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider leading-tight">{description}</p>
    </div>
    <button
      onClick={() => onChange(!enabled)}
      className={`w-16 h-8 p-1 transition-all duration-500 flex-shrink-0 border-2 relative ${enabled ? 'border-primary shadow-[0_0_15px_rgba(0,255,255,0.3)] bg-primary/5' : 'border-white/10 bg-white/5'}`}
    >
      <motion.div
        animate={{ x: enabled ? 30 : 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 30 }}
        className={`h-full w-6 shadow-[0_0_10px_rgba(0,255,255,0.5)] ${enabled ? 'bg-primary' : 'bg-gray-700'}`}
      />
    </button>
  </div>
);

const ResolvedUser = ({ userId }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchUser = async () => {
      if (!userId) return;
      try {
        const res = await axios.get(`/api/user/resolve/${userId}`);
        setData(res.data);
      } catch (err) {
        setData({ global_name: 'Unknown User', username: 'unknown' });
      } finally {
        setLoading(false);
      }
    };
    fetchUser();
  }, [userId]);

  if (loading) return <div className="w-24 h-4 bg-white/5 animate-pulse"></div>;

  return (
    <div className="flex items-center gap-3">
      <div className="w-8 h-8 bg-primary/10 overflow-hidden flex-shrink-0 border border-white/5">
        {data?.avatar ? (
          <img src={`https://cdn.discordapp.com/avatars/${userId}/${data.avatar}.png`} className="w-full h-full object-cover" alt="avatar" />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-primary font-black text-[10px] uppercase font-['Orbitron']">
            {data?.global_name?.charAt(0) || data?.username?.charAt(0) || '?'}
          </div>
        )}
      </div>
      <div className="flex flex-col">
        <span className="text-sm font-bold text-gray-300 font-['Orbitron']">{data?.global_name || data?.username}</span>
        <span className="text-[9px] text-gray-600 font-bold tracking-widest">{userId}</span>
      </div>
    </div>
  );
};

const AutoMod = () => {
  const { guildId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [guildName, setGuildName] = useState('Loading...');
  const [guildIcon, setGuildIcon] = useState(null);
  const [originalSettings, setOriginalSettings] = useState(null);
  const [newUser, setNewUser] = useState('');
  const [newChannel, setNewChannel] = useState('');
  const [newRole, setNewRole] = useState('');
  const [availableChannels, setAvailableChannels] = useState([]);
  const [availableRoles, setAvailableRoles] = useState([]);

  const [settings, setSettings] = useState({
    enabled: false,
    punishment: 'timeout',
    timeoutDuration: 60,
    protections: {
      anti_spam: false,
      anti_caps: false,
      anti_link: false,
      anti_invites: false,
      anti_mention: false,
      anti_emoji: false,
      anti_nsfw: false
    },
    mentionLimit: 5,
    whitelist: {
      channels: [],
      roles: [],
      users: []
    }
  });

  const hasChanges = JSON.stringify(originalSettings) !== JSON.stringify(settings);

  useEffect(() => {
    fetchSettings();
    fetchGuildInfo();
    fetchDiscordData();
  }, [guildId]);

  const fetchDiscordData = async () => {
    try {
      const [chanRes, roleRes] = await Promise.all([
        axios.get(`/api/guild/${guildId}/channels?type=text`),
        axios.get(`/api/guild/${guildId}/roles`)
      ]);
      setAvailableChannels(Array.isArray(chanRes.data) ? chanRes.data : []);
      setAvailableRoles(Array.isArray(roleRes.data) ? roleRes.data.filter(r => r.name !== '@everyone') : []);
    } catch (err) {
      console.error('Failed to fetch Discord data:', err);
      setAvailableChannels([]);
      setAvailableRoles([]);
    }
  };

  const fetchGuildInfo = async () => {
    try {
      const res = await axios.get('/api/user/guilds');
      const guild = res.data.find(g => g.id === guildId);
      if (guild) {
        setGuildName(guild.name);
        setGuildIcon(guild.icon);
      }
    } catch (err) { }
  };

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/guild/${guildId}/automod`);
      const dbData = res.data || {};
      
      const mergedSettings = {
        ...settings,
        ...dbData,
        protections: {
          ...settings.protections,
          ...(dbData.protections || {})
        },
        whitelist: {
          ...settings.whitelist,
          ...(dbData.whitelist || {})
        }
      };

      setSettings(mergedSettings);
      setOriginalSettings(mergedSettings);
    } catch (err) {
      console.error('Failed to fetch settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const updateProt = (key, val) => {
    setSettings(s => ({ ...s, protections: { ...s.protections, [key]: val } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.post(`/api/guild/${guildId}/automod`, settings);
      setOriginalSettings(settings);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => setSettings(originalSettings);

  const handleAddWhitelist = (type, value) => {
    if (!value || typeof value !== 'string' || !value.match(/^\d{17,20}$/)) return alert('Invalid ID');
    if (settings?.whitelist?.[type]?.includes(value)) return alert('Already whitelisted');

    setSettings(prev => ({
      ...prev,
      whitelist: {
        ...(prev?.whitelist || {}),
        [type]: [...(prev?.whitelist?.[type] || []), value]
      }
    }));
    
    if (type === 'users') setNewUser('');
    if (type === 'channels') setNewChannel('');
    if (type === 'roles') setNewRole('');
  };

  const handleRemoveWhitelist = (type, value) => {
    setSettings(prev => ({
      ...prev,
      whitelist: {
        ...(prev?.whitelist || {}),
        [type]: (prev?.whitelist?.[type] || []).filter(v => v !== value)
      }
    }));
  };

  const TabButton = ({ id, label, icon: Icon }) => (
    <button
      onClick={() => setActiveTab(id)}
      className={`btn-geometric px-8 py-4 flex items-center gap-3 border transition-all ${activeTab === id ? 'bg-primary/10 border-primary text-primary shadow-neon-sm' : 'bg-white/5 border-white/5 text-gray-500 hover:text-white'}`}
    >
      <Icon size={14} /> {label}
    </button>
  );

  if (loading) return (
    <div className="py-40 flex flex-col items-center justify-center space-y-4">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin shadow-neon"></div>
    </div>
  );

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700 pb-32">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-center gap-6 flex-1 min-w-0">
          <div className="w-20 h-20 bg-black border border-white/5 overflow-hidden shadow-neon-sm flex-shrink-0">
            {guildIcon ? (
              <img src={`https://cdn.discordapp.com/icons/${guildId}/${guildIcon}.png`} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-primary font-black text-2xl">{guildName.charAt(0)}</div>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl md:text-4xl font-black font-['Orbitron'] tracking-[0.2em] mb-1 uppercase line-clamp-2">
              {guildName} <span className="text-primary glow-text whitespace-nowrap">AutoMod</span>
            </h1>
            <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.3em] font-['Rajdhani'] opacity-60">System Status: <span className={settings.enabled ? "text-primary" : "text-red-500"}>{settings.enabled ? "Active" : "Disabled"}</span></p>
          </div>
        </div>

        <div className="flex items-center gap-4 flex-shrink-0">
          <button onClick={() => navigate('/servers')} className="btn-geometric btn-geometric-outline px-6 py-4 text-gray-400 font-['Orbitron'] text-[10px] uppercase tracking-widest font-black">Switch Server</button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-4 p-2 bg-white/5 border border-white/5 w-fit">
        <TabButton id="general" label="Configuration" icon={SettingsIcon} />
        <TabButton id="filters" label="Content Filters" icon={Shield} />
        <TabButton id="whitelist" label="Whitelist" icon={Users} />
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'general' && (
          <motion.div
            key="general" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-8"
          >
            <div className="lg:col-span-2 space-y-10">
              {/* Master Switch */}
              <div className="glass-card p-10 bg-gradient-to-br from-primary/10 via-transparent to-transparent border-primary/20 relative overflow-hidden">
                <div className="relative z-10 flex items-center justify-between">
                  <div className="space-y-2">
                    <h2 className="text-2xl font-black uppercase tracking-tighter">Automod System</h2>
                    <p className="text-gray-400 text-sm font-medium">Enable or disable the entire automated moderation system.</p>
                  </div>
                  <button
                    onClick={() => setSettings(s => ({ ...s, enabled: !s.enabled }))}
                    className={`w-20 h-20 flex items-center justify-center border-4 transition-all duration-500 ${settings.enabled ? 'bg-primary/20 border-primary shadow-neon text-primary' : 'bg-white/5 border-white/10 text-gray-500'}`}
                    style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
                  >
                    <Power size={32} />
                  </button>
                </div>
              </div>

              {/* Thresholds */}
              <div className="space-y-4">
                <div className="flex items-center gap-3 px-2">
                  <Zap size={16} className="text-primary" />
                  <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">Threshold Configuration</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="glass-card p-6 border-white/5 bg-white/[0.02] flex flex-col justify-between">
                    <div className="space-y-1 mb-4">
                      <h4 className="text-[11px] font-black uppercase tracking-widest text-white font-['Orbitron']">Mention Limit</h4>
                      <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider">Number of mentions allowed within 10 seconds.</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <input 
                        type="range" 
                        min="1" 
                        max="20" 
                        value={settings.mentionLimit} 
                        onChange={(e) => setSettings(s => ({...s, mentionLimit: parseInt(e.target.value)}))}
                        className="flex-1 accent-primary"
                        disabled={!settings.enabled}
                      />
                      <span className="text-primary font-black font-['Orbitron'] w-8 text-center">{settings.mentionLimit}</span>
                    </div>
                  </div>

                  <div className="glass-card p-6 border-white/5 bg-white/[0.02] flex flex-col justify-between">
                    <div className="space-y-1 mb-4">
                      <h4 className="text-[11px] font-black uppercase tracking-widest text-white font-['Orbitron']">Timeout Duration</h4>
                      <p className="text-[9px] text-gray-500 font-bold uppercase tracking-wider">Length of timeout punishment in seconds.</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <input 
                        type="number" 
                        value={settings.timeoutDuration} 
                        onChange={(e) => setSettings(s => ({...s, timeoutDuration: parseInt(e.target.value) || 0}))}
                        className="bg-white/5 border border-white/10 p-2 text-xs font-black text-primary font-['Orbitron'] w-full outline-none focus:border-primary/40"
                        disabled={!settings.enabled || settings.punishment !== 'timeout'}
                      />
                      <span className="text-gray-500 text-[10px] font-bold uppercase tracking-widest">SEC</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Punishment Column */}
            <div className="space-y-6">
              <div className="glass-card p-8 bg-[#080808] border-primary/20 shadow-neon-sm">
                <h3 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-3 text-gray-400"><Gavel size={18} className="text-primary" /> Violation Action</h3>
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest mb-4">The action taken when a user triggers an automod filter.</p>
                <div className="space-y-3">
                  {['warn', 'timeout', 'kick', 'ban'].map((type) => (
                    <button
                      key={type}
                      disabled={!settings.enabled}
                      onClick={() => setSettings(s => ({ ...s, punishment: type }))}
                      className={`w-full p-5 border flex items-center justify-between transition-all ${settings.punishment === type ? 'bg-primary/10 border-primary text-primary shadow-neon-sm' : 'bg-white/5 border-white/5 text-gray-600 hover:bg-white/10'} ${!settings.enabled && 'opacity-50 cursor-not-allowed'}`}
                      style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
                    >
                      <span className="font-black uppercase tracking-widest text-[10px] font-['Orbitron']">{type}</span>
                      {settings.punishment === type && <CheckCircle2 size={16} />}
                    </button>
                  ))}
                </div>
                {settings.punishment === 'timeout' && (
                  <div className="mt-4 p-4 bg-primary/5 border border-primary/20 flex gap-3 items-start">
                    <Info size={14} className="text-primary mt-0.5" />
                    <p className="text-[9px] text-gray-400 font-bold uppercase tracking-wider leading-relaxed">
                      Ensure the bot has "Moderate Members" permission to execute timeouts.
                    </p>
                  </div>
                )}
              </div>

              <div className="glass-card p-8 bg-blue-500/5 border-blue-500/20">
                <div className="flex items-center gap-4 mb-4">
                  <ShieldAlert className="text-blue-500" size={20} />
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-blue-500">Security Tip</h4>
                </div>
                <p className="text-[10px] text-gray-500 font-bold uppercase tracking-widest leading-relaxed">
                  Automod works best when combined with a strict whitelist. Ensure staff members are whitelisted to prevent accidental triggers.
                </p>
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'filters' && (
          <motion.div
            key="filters" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
            className="space-y-10"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Toggle 
                label="Anti-Spam" 
                description="Blocks rapid message repetition." 
                enabled={settings.protections.anti_spam} 
                onChange={(v) => updateProt('anti_spam', v)} 
                disabled={!settings.enabled} 
              />
              <Toggle 
                label="Anti-Caps" 
                description="Detects messages with excessive capitalization." 
                enabled={settings.protections.anti_caps} 
                onChange={(v) => updateProt('anti_caps', v)} 
                disabled={!settings.enabled} 
              />
              <Toggle 
                label="Anti-Link" 
                description="Prevents sharing of unauthorized links." 
                enabled={settings.protections.anti_link} 
                onChange={(v) => updateProt('anti_link', v)} 
                disabled={!settings.enabled} 
              />
              <Toggle 
                label="Anti-Invite" 
                description="Blocks Discord server invite links." 
                enabled={settings.protections.anti_invites} 
                onChange={(v) => updateProt('anti_invites', v)} 
                disabled={!settings.enabled} 
              />
              <Toggle 
                label="Anti-Mention" 
                description="Protects against mass user/role mentions." 
                enabled={settings.protections.anti_mention} 
                onChange={(v) => updateProt('anti_mention', v)} 
                disabled={!settings.enabled} 
              />
              <Toggle 
                label="Anti-Emoji" 
                description="Limits emoji spam in single messages." 
                enabled={settings.protections.anti_emoji} 
                onChange={(v) => updateProt('anti_emoji', v)} 
                disabled={!settings.enabled} 
              />
              <Toggle 
                label="Anti-NSFW" 
                description="Filters known NSFW keywords and domains." 
                enabled={settings.protections.anti_nsfw} 
                onChange={(v) => updateProt('anti_nsfw', v)} 
                disabled={!settings.enabled} 
              />
            </div>

            <div className="glass-card p-10 bg-yellow-500/5 border-yellow-500/20 flex gap-6 items-center">
               <div className="w-16 h-16 bg-yellow-500/10 flex items-center justify-center text-yellow-500 border border-yellow-500/20 shadow-[0_0_15px_rgba(234,179,8,0.2)]">
                  <AlertCircle size={32} />
               </div>
               <div className="space-y-2">
                  <h3 className="text-lg font-black uppercase tracking-tighter text-yellow-500">Important Note</h3>
                  <p className="text-gray-400 text-sm font-medium">Some filters may have false positives. Use the whitelist to exempt trusted channels and roles from these checks.</p>
               </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'whitelist' && (
          <motion.div key="whitelist" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-10">
            {/* Whitelist Input Groups */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Users */}
              <div className="glass-card p-8 border-white/5 flex flex-col gap-6">
                <div className="flex items-center gap-3">
                  <Users size={18} className="text-primary" />
                  <h3 className="text-xs font-black uppercase tracking-widest">Whitelisted Users</h3>
                </div>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="User ID..."
                    value={newUser || ''}
                    onChange={(e) => setNewUser(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 py-3 px-4 text-[10px] font-black uppercase tracking-widest outline-none focus:border-primary/30 font-['Orbitron']"
                  />
                  <button onClick={() => handleAddWhitelist('users', newUser)} className="absolute right-2 top-1/2 -translate-y-1/2 text-primary hover:scale-110 transition-all"><UserPlus size={16} /></button>
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2 custom-scrollbar">
                  {(settings?.whitelist?.users || []).map(id => (
                    <div key={id} className="flex items-center justify-between p-3 bg-white/5 border border-white/5 hover:border-primary/20 transition-all group">
                       <ResolvedUser userId={id} />
                       <button onClick={() => handleRemoveWhitelist('users', id)} className="text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14} /></button>
                    </div>
                  ))}
                  {(settings?.whitelist?.users || []).length === 0 && <p className="text-center py-4 text-[9px] font-bold text-gray-700 uppercase tracking-widest">No users added</p>}
                </div>
              </div>

              {/* Channels */}
              <div className="glass-card p-8 border-white/5 flex flex-col gap-6">
                <div className="flex items-center gap-3">
                  <Hash size={18} className="text-primary" />
                  <h3 className="text-xs font-black uppercase tracking-widest">Whitelisted Channels</h3>
                </div>
                <div className="relative group">
                   <select
                    value=""
                    onChange={(e) => handleAddWhitelist('channels', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 py-3 px-4 text-[10px] font-black uppercase tracking-widest outline-none focus:border-primary/30 font-['Orbitron'] appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Select Channel...</option>
                    {(availableChannels || []).map(c => (
                      <option key={c.id} value={c.id} className="bg-black text-white">{c.name}</option>
                    ))}
                  </select>
                  <ChevronRight size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-600 group-hover:text-primary transition-colors pointer-events-none rotate-90" />
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2 custom-scrollbar">
                  {(settings?.whitelist?.channels || []).map(id => {
                    const channel = (availableChannels || []).find(c => c.id === id);
                    return (
                      <div key={id} className="flex items-center justify-between p-3 bg-white/5 border border-white/5 hover:border-primary/20 transition-all group">
                         <span className="text-[10px] font-black uppercase tracking-widest text-gray-300 font-['Orbitron']"># {channel?.name || id}</span>
                         <button onClick={() => handleRemoveWhitelist('channels', id)} className="text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14} /></button>
                      </div>
                    );
                  })}
                  {(settings?.whitelist?.channels || []).length === 0 && <p className="text-center py-4 text-[9px] font-bold text-gray-700 uppercase tracking-widest">No channels added</p>}
                </div>
              </div>

              {/* Roles */}
              <div className="glass-card p-8 border-white/5 flex flex-col gap-6">
                <div className="flex items-center gap-3">
                  <ShieldCheck size={18} className="text-primary" />
                  <h3 className="text-xs font-black uppercase tracking-widest">Whitelisted Roles</h3>
                </div>
                <div className="relative group">
                   <select
                    value=""
                    onChange={(e) => handleAddWhitelist('roles', e.target.value)}
                    className="w-full bg-white/5 border border-white/10 py-3 px-4 text-[10px] font-black uppercase tracking-widest outline-none focus:border-primary/30 font-['Orbitron'] appearance-none cursor-pointer"
                  >
                    <option value="" disabled>Select Role...</option>
                    {(availableRoles || []).map(r => (
                      <option key={r.id} value={r.id} className="bg-black text-white">{r.name}</option>
                    ))}
                  </select>
                  <ChevronRight size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-600 group-hover:text-primary transition-colors pointer-events-none rotate-90" />
                </div>
                <div className="max-h-60 overflow-y-auto space-y-2 custom-scrollbar">
                  {(settings?.whitelist?.roles || []).map(id => {
                    const role = (availableRoles || []).find(r => r.id === id);
                    return (
                      <div key={id} className="flex items-center justify-between p-3 bg-white/5 border border-white/5 hover:border-primary/20 transition-all group">
                         <span className="text-[10px] font-black uppercase tracking-widest text-gray-300 font-['Orbitron']">@ {role?.name || id}</span>
                         <button onClick={() => handleRemoveWhitelist('roles', id)} className="text-gray-600 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"><Trash2 size={14} /></button>
                      </div>
                    );
                  })}
                  {(settings?.whitelist?.roles || []).length === 0 && <p className="text-center py-4 text-[9px] font-bold text-gray-700 uppercase tracking-widest">No roles added</p>}
                </div>
              </div>

            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Save Bar */}
      <AnimatePresence>
        {hasChanges && (
          <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }} className="fixed bottom-10 inset-x-0 flex justify-center z-50 px-6">
            <div className="w-full max-w-2xl glass-card bg-[#080808]/90 border-primary/30 p-4 flex items-center justify-between shadow-2xl backdrop-blur-2xl">
              <div className="flex items-center gap-4 pl-4">
                <div
                  className="p-2 bg-primary/10 border border-white/5"
                  style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
                ><AlertTriangle size={20} className="text-primary animate-pulse" /></div>
                <div>
                  <p className="text-xs font-black uppercase tracking-widest text-white">Unsaved Changes</p>
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">AutoMod configuration modified</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={handleDiscard} className="btn-geometric btn-geometric-outline px-6 py-3 border-transparent hover:bg-transparent text-gray-500 hover:text-white">Discard</button>
                <button onClick={handleSave} disabled={saving} className="btn-geometric btn-geometric-primary px-8 py-3 flex items-center gap-2">
                  {saving ? <RotateCcw size={14} className="animate-spin" /> : <Save size={14} />} {saving ? 'Deploying...' : 'Apply Protocols'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Plus = ({ size }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>;

export default AutoMod;
