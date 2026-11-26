import React, { useState, useEffect } from 'react';
import {
  Shield, ShieldAlert, Zap, Save, Power, RotateCcw, CheckCircle2,
  AlertTriangle, Users, History, Search, Trash2, UserPlus, Fingerprint,
  Clock, Gavel, Layout, MessageSquare, ShieldCheck, Siren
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

const LogContent = ({ content }) => {
  if (!content) return null;

  // Clean up markdown bold if present
  const cleanContent = content.replace(/\*\*/g, '');

  // Split by mentions
  const parts = cleanContent.split(/(<@\d+>)/g);

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 py-1">
      {parts.map((part, i) => {
        const mentionMatch = part.match(/<@(\d+)>/);
        if (mentionMatch) {
          return (
            <div key={i} className="bg-white/5 border border-white/5 p-1 pr-3 scale-90 origin-left">
              <ResolvedUser userId={mentionMatch[1]} />
            </div>
          );
        }

        // Split by KEY: values
        const subParts = part.split(/([A-Z]+:)/g);
        return subParts.map((sub, j) => {
          if (sub.match(/^[A-Z]+:$/)) {
            return (
              <span key={`${i}-${j}`} className="text-primary font-black text-[9px] uppercase tracking-[0.2em] font-['Orbitron'] border-b border-primary/20 pb-0.5 ml-2 first:ml-0">
                {sub}
              </span>
            );
          }
          return (
            <span key={`${i}-${j}`} className="text-gray-300 font-bold text-[10px] uppercase tracking-widest">
              {sub}
            </span>
          );
        });
      })}
    </div>
  );
};

const ProtectionGroup = ({ title, icon: Icon, children }) => (
  <div className="space-y-4">
    <div className="flex items-center gap-3 px-2">
      <Icon size={16} className="text-primary" />
      <h3 className="text-xs font-black uppercase tracking-[0.2em] text-gray-500">{title}</h3>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {children}
    </div>
  </div>
);

const AntiNuke = () => {
  const { guildId } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('general');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [guildName, setGuildName] = useState('Loading...');
  const [guildIcon, setGuildIcon] = useState(null);
  const [logs, setLogs] = useState([]);
  const [originalSettings, setOriginalSettings] = useState(null);
  const [newUser, setNewUser] = useState('');

  const [settings, setSettings] = useState({
    enabled: false,
    panic: false,
    punishment: 'ban',
    extraowners: [],
    whitelist: [],
    whitelists: {}, // Map of userId -> { permKey: boolean }
    protections: {
      anti_ban: true, anti_unban: true, anti_kick: true,
      anti_bot: true, channel_protection: true, role_protection: true,
      member_update: true, emoji_sticker: true, guild_settings: true,
      webhook_security: true, automod_protection: true, guild_events: true,
      thread_protection: true, invite_protection: true, everyone_ping: true,
      member_prune: true
    }
  });

  const [editingPerms, setEditingPerms] = useState(null); // { userId, perms }

  const hasChanges = JSON.stringify(originalSettings) !== JSON.stringify(settings);

  useEffect(() => {
    fetchSettings();
    fetchGuildInfo();
    fetchLogs();

    // Auto-refresh logs every 10 seconds while on logs tab
    const interval = setInterval(() => {
      if (activeTab === 'logs') fetchLogs();
    }, 10000);

    return () => clearInterval(interval);
  }, [guildId, activeTab]);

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
      const res = await axios.get(`/api/guild/${guildId}/antinuke`);
      const dbSettings = res.data;

      // Smart Merge: Ensure all 16 protections exist even if DB is partial
      const mergedSettings = {
        ...settings, // Start with our full 16-module template
        ...dbSettings, // Overwrite with what's in the DB
        whitelists: dbSettings.whitelists || {},
        protections: {
          ...settings.protections,
          ...(dbSettings.protections || {})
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

  const fetchLogs = async () => {
    try {
      const res = await axios.get(`/api/guild/${guildId}/logs`);
      setLogs(res.data);
    } catch (err) { }
  };

  const updateProt = (key, val) => {
    setSettings(s => ({ ...s, protections: { ...s.protections, [key]: val } }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await axios.post(`/api/guild/${guildId}/antinuke`, settings);
      setOriginalSettings(settings);
    } catch (err) {
      alert(err.response?.data?.error || 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  const handleDiscard = () => setSettings(originalSettings);

  const handleAddUser = (type) => {
    if (!newUser.match(/^\d{17,20}$/)) return alert('Invalid Discord User ID');

    if (type === 'extraowners') {
      if (settings.extraowners.includes(newUser)) return alert('User already added');
      setSettings(prev => ({ ...prev, extraowners: [...prev.extraowners, newUser] }));
    } else {
      if (settings.whitelists[newUser] || settings.whitelist.includes(newUser)) return alert('User already whitelisted');

      // Default to full bypass for new whitelist entries
      const defaultPerms = Object.keys(settings.protections).reduce((acc, key) => {
        acc[key] = true;
        return acc;
      }, {});

      setSettings(prev => ({
        ...prev,
        whitelists: { ...prev.whitelists, [newUser]: defaultPerms }
      }));
    }
    setNewUser('');
  };

  const handleRemoveUser = (type, userId) => {
    setSettings(prev => {
      const newState = { ...prev };
      if (type === 'extraowners') {
        newState.extraowners = prev.extraowners.filter(id => id !== userId);
      } else {
        const newWhitelists = { ...prev.whitelists };
        delete newWhitelists[userId];
        newState.whitelists = newWhitelists;
        newState.whitelist = prev.whitelist.filter(id => id !== userId);
      }
      return newState;
    });
  };

  const toggleUserPerm = (userId, permKey) => {
    setSettings(prev => {
      const userPerms = prev.whitelists[userId] || {};
      return {
        ...prev,
        whitelists: {
          ...prev.whitelists,
          [userId]: {
            ...userPerms,
            [permKey]: !userPerms[permKey]
          }
        }
      };
    });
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
              {guildName} <span className="text-primary glow-text whitespace-nowrap">Security</span>
            </h1>
            <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.3em] font-['Rajdhani'] opacity-60">System Status: <span className="text-primary">Fully Shielded</span></p>
          </div>
        </div>

        <div className="flex items-center gap-4 flex-shrink-0">
          <button onClick={() => navigate('/servers')} className="btn-geometric btn-geometric-outline px-6 py-4 text-gray-400 font-['Orbitron'] text-[10px] uppercase tracking-widest font-black">Switch Server</button>
        </div>
      </div>


      {/* Tabs */}
      <div className="flex flex-wrap gap-4 p-2 bg-white/5 border border-white/5 w-fit">
        <TabButton id="general" label="Protection" icon={Shield} />
        <TabButton id="whitelist" label="Whitelist" icon={Users} />
        <TabButton id="extraowners" label="Extra Owners" icon={Fingerprint} />
        <TabButton id="logs" label="Audit Logs" icon={History} />
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'general' && (
          <motion.div
            key="general" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }}
            className="grid grid-cols-1 lg:grid-cols-3 gap-8"
          >
            <div className="lg:col-span-2 space-y-10">
              {/* Global Switch */}
              <div className="glass-card p-10 bg-gradient-to-br from-primary/10 via-transparent to-transparent border-primary/20 relative overflow-hidden">
                <div className="relative z-10 flex items-center justify-between">
                  <div className="space-y-2">
                    <h2 className="text-2xl font-black uppercase tracking-tighter">Master Protection</h2>
                    <p className="text-gray-400 text-sm font-medium">Toggle all security modules for this server.</p>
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

              {/* Protection Modules */}
              <ProtectionGroup title="Moderation Shields" icon={Gavel}>
                <Toggle label="Anti-Ban" description="Prevents mass member bans." enabled={settings.protections.anti_ban} onChange={(v) => updateProt('anti_ban', v)} disabled={!settings.enabled} />
                <Toggle label="Anti-Unban" description="Blocks unauthorized unbans." enabled={settings.protections.anti_unban} onChange={(v) => updateProt('anti_unban', v)} disabled={!settings.enabled} />
                <Toggle label="Anti-Kick" description="Stops mass member removals." enabled={settings.protections.anti_kick} onChange={(v) => updateProt('anti_kick', v)} disabled={!settings.enabled} />
                <Toggle label="Member Prune" description="Blocks mass prune attempts." enabled={settings.protections.member_prune} onChange={(v) => updateProt('member_prune', v)} disabled={!settings.enabled} />
              </ProtectionGroup>

              <ProtectionGroup title="Structural Security" icon={Layout}>
                <Toggle label="Channel Shield" description="Blocks channel nuking." enabled={settings.protections.channel_protection} onChange={(v) => updateProt('channel_protection', v)} disabled={!settings.enabled} />
                <Toggle label="Role Shield" description="Prevents mass role deletes." enabled={settings.protections.role_protection} onChange={(v) => updateProt('role_protection', v)} disabled={!settings.enabled} />
                <Toggle label="Webhook Security" description="Blocks ghost webhooks." enabled={settings.protections.webhook_security} onChange={(v) => updateProt('webhook_security', v)} disabled={!settings.enabled} />
                <Toggle label="Guild Settings" description="Protects server properties." enabled={settings.protections.guild_settings} onChange={(v) => updateProt('guild_settings', v)} disabled={!settings.enabled} />
              </ProtectionGroup>

              <ProtectionGroup title="Content & Access" icon={MessageSquare}>
                <Toggle label="Invite Protection" description="Blocks suspicious invites." enabled={settings.protections.invite_protection} onChange={(v) => updateProt('invite_protection', v)} disabled={!settings.enabled} />
                <Toggle label="Everyone Ping" description="Blocks unauthorized pings." enabled={settings.protections.everyone_ping} onChange={(v) => updateProt('everyone_ping', v)} disabled={!settings.enabled} />
                <Toggle label="Thread Shield" description="Blocks spam thread creation." enabled={settings.protections.thread_protection} onChange={(v) => updateProt('thread_protection', v)} disabled={!settings.enabled} />
                <Toggle label="Emoji/Sticker" description="Prevents content deletion." enabled={settings.protections.emoji_sticker} onChange={(v) => updateProt('emoji_sticker', v)} disabled={!settings.enabled} />
              </ProtectionGroup>

              <ProtectionGroup title="Automation Guards" icon={Zap}>
                <Toggle label="Bot Gatekeeper" description="Blocks untrusted bots." enabled={settings.protections.anti_bot} onChange={(v) => updateProt('anti_bot', v)} disabled={!settings.enabled} />
                <Toggle label="AutoMod Shield" description="Protects automod rules." enabled={settings.protections.automod_protection} onChange={(v) => updateProt('automod_protection', v)} disabled={!settings.enabled} />
                <Toggle label="Guild Events" description="Protects server events." enabled={settings.protections.guild_events} onChange={(v) => updateProt('guild_events', v)} disabled={!settings.enabled} />
                <Toggle label="Member Update" description="Blocks mass profile edits." enabled={settings.protections.member_update} onChange={(v) => updateProt('member_update', v)} disabled={!settings.enabled} />
              </ProtectionGroup>
            </div>

            <div className="space-y-6">
              <div className="glass-card p-8 bg-[#080808] border-primary/20 shadow-neon-sm">
                <h3 className="text-sm font-black uppercase tracking-widest mb-6 flex items-center gap-3 text-gray-400"><Siren size={18} className="text-primary animate-pulse" /> Threat Response</h3>
                <div className="space-y-3 mb-6">
                  {['ban', 'kick', 'strip'].map((type) => (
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

                <div className="pt-6 border-t border-white/5">
                  <Toggle
                    label="Recovery Mode"
                    description="Auto-restore deleted channels/roles."
                    enabled={settings.recovery}
                    onChange={(v) => setSettings(s => ({ ...s, recovery: v }))}
                    disabled={!settings.enabled}
                  />
                </div>
              </div>

              <div className="glass-card p-8 bg-red-500/5 border-red-500/20">
                <div className="flex items-center gap-4 mb-4">
                  <ShieldAlert className="text-red-500" size={20} />
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-red-500">Panic Protocol</h4>
                </div>
                <button
                  onClick={() => setSettings(s => ({ ...s, panic: !s.panic }))}
                  className={`w-full py-4 font-black uppercase tracking-widest text-[10px] transition-all border font-['Orbitron'] ${settings.panic ? 'bg-red-500 text-white shadow-[0_0_20px_rgba(239,68,68,0.5)]' : 'bg-white/5 border-white/10 text-red-500 hover:bg-red-500/10'}`}
                  style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
                >
                  {settings.panic ? 'Panic Active' : 'Engage Panic'}
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {(activeTab === 'whitelist' || activeTab === 'extraowners') && (
          <motion.div key={activeTab} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
            <div className="glass-card p-10 flex flex-col md:flex-row items-center justify-between gap-8">
              <div className="space-y-2">
                <h2 className="text-2xl font-black uppercase tracking-tighter">{activeTab === 'whitelist' ? 'Security Whitelist' : 'Extra Owners'}</h2>
                <p className="text-gray-400 text-sm font-medium">{activeTab === 'whitelist' ? 'Users added here can bypass Anti-Nuke restrictions.' : 'Extra owners have full administrative access to the bot dashboard.'}</p>
              </div>
              <div className="flex items-center gap-4 w-full md:w-auto">
                <div className="relative flex-1">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" size={16} />
                  <input
                    type="text"
                    placeholder="Discord User ID..."
                    value={newUser}
                    onChange={(e) => setNewUser(e.target.value)}
                    className="w-full md:w-64 bg-white/5 border border-white/10 py-4 pl-12 pr-4 text-[10px] font-black uppercase tracking-widest outline-none focus:border-primary/30 font-['Orbitron']"
                    style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
                  />
                </div>
                <button
                  onClick={() => handleAddUser(activeTab === 'whitelist' ? 'whitelist' : 'extraowners')}
                  className="px-6 py-4 bg-primary text-black shadow-neon hover:scale-105 transition-all"
                  style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
                >
                  <UserPlus size={18} />
                </button>
              </div>
            </div>

            <div className="glass-card overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-white/5 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">
                    <th className="px-8 py-6">User ID</th>
                    <th className="px-8 py-6">Type</th>
                    <th className="px-8 py-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {((activeTab === 'whitelist' ? [...settings.whitelist, ...Object.keys(settings.whitelists)] : settings.extraowners))?.length > 0 ? (activeTab === 'whitelist' ? [...new Set([...settings.whitelist, ...Object.keys(settings.whitelists)])] : settings.extraowners).map(userId => (
                    <tr key={userId} className="hover:bg-white/[0.02] transition-colors group">
                      <td className="px-8 py-6">
                        <ResolvedUser userId={userId} />
                      </td>
                      <td className="px-8 py-6">
                        {activeTab === 'whitelist' ? (
                          <button
                            onClick={() => setEditingPerms({ userId, perms: settings.whitelists[userId] || { full: true } })}
                            className="btn-geometric btn-geometric-outline px-4 py-2 border-primary/20 text-primary hover:border-primary/50"
                          >
                            {settings.whitelists[userId] ? 'Custom Access' : 'Full Bypass'}
                          </button>
                        ) : (
                          <span className="px-3 py-1 bg-primary/10 text-primary text-[8px] font-black uppercase border border-primary/20 font-['Orbitron']">Root Owner</span>
                        )}
                      </td>
                      <td className="px-8 py-6 text-right">
                        <button onClick={() => handleRemoveUser(activeTab === 'whitelist' ? 'whitelist' : 'extraowners', userId)} className="text-gray-600 hover:text-red-500 transition-colors"><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  )) : (
                    <tr><td colSpan="3" className="px-8 py-20 text-center text-gray-600 font-black uppercase tracking-widest text-xs opacity-40">No entries found</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Permission Modal */}
            <AnimatePresence>
              {editingPerms && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setEditingPerms(null)} className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.9, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 20 }}
                    className="w-full max-w-2xl bg-[#080808] border border-white/10 overflow-hidden relative z-10 shadow-2xl"
                    style={{ clipPath: 'polygon(30px 0, 100% 0, 100% calc(100% - 30px), calc(100% - 30px) 100%, 0 100%, 0 30px)' }}
                  >
                    <div className="p-8 border-b border-white/5 flex items-center justify-between">
                      <div>
                        <h3 className="text-xl font-black uppercase tracking-tighter font-['Orbitron']">Edit Permissions</h3>
                        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-1">User ID: {editingPerms.userId}</p>
                      </div>
                      <button onClick={() => setEditingPerms(null)} className="w-10 h-10 flex items-center justify-center hover:bg-white/5 transition-colors border border-white/5"><Trash2 size={20} /></button>
                    </div>

                    <div className="p-8 max-h-[60vh] overflow-y-auto custom-scrollbar">
                      {settings.whitelists[editingPerms.userId] ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {Object.keys(settings.protections).map(key => (
                            <button
                              key={key}
                              onClick={() => toggleUserPerm(editingPerms.userId, key)}
                              className={`p-4 border flex items-center justify-between transition-all ${settings.whitelists[editingPerms.userId][key] ? 'bg-primary/10 border-primary/40 text-primary shadow-neon-sm' : 'bg-white/5 border-white/5 text-gray-600'}`}
                              style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
                            >
                              <span className="text-[10px] font-black uppercase tracking-widest">{key.replace(/_/g, ' ')}</span>
                              <div className={`w-2 h-2 ${settings.whitelists[editingPerms.userId][key] ? 'bg-primary shadow-neon' : 'bg-white/10'}`}></div>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="py-20 text-center space-y-6">
                          <div
                            className="w-20 h-20 bg-primary/10 flex items-center justify-center mx-auto text-primary"
                            style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
                          ><ShieldCheck size={40} /></div>
                          <div className="space-y-2">
                            <h4 className="text-lg font-black uppercase font-['Orbitron']">Legacy Whitelist Entry</h4>
                            <p className="text-gray-500 text-sm max-w-xs mx-auto">This user has full bypass permissions. To give them custom access, you must re-add them to the whitelist.</p>
                          </div>
                          <button
                            onClick={() => {
                              const defaultPerms = Object.keys(settings.protections).reduce((acc, key) => { acc[key] = true; return acc; }, {});
                              setSettings(prev => ({ ...prev, whitelists: { ...prev.whitelists, [editingPerms.userId]: defaultPerms } }));
                              setEditingPerms(curr => ({ ...curr, perms: defaultPerms }));
                            }}
                            className="btn-geometric btn-geometric-primary px-8 py-3"
                          >
                            Convert to Custom Access
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="p-8 border-t border-white/5 flex justify-end bg-black/20">
                      <button onClick={() => setEditingPerms(null)} className="btn-geometric btn-geometric-outline px-10 py-3">Done</button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        )}

        {activeTab === 'logs' && (
          <motion.div key="logs" initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="space-y-6">
            <div className="glass-card p-10 flex items-center justify-between">
              <h2 className="text-2xl font-black uppercase tracking-tighter">Security Logs</h2>
              <button onClick={fetchLogs} className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-primary hover:glow-text transition-all"><RotateCcw size={14} /> Refresh Logs</button>
            </div>
            <div className="space-y-3">
              {logs.length > 0 ? logs.map((log, i) => (
                <div key={i} className="glass-card p-6 flex items-center justify-between border-l-4 border-primary bg-primary/5 group hover:bg-primary/10 transition-all">
                  <div className="flex items-center gap-6">
                    <div
                      className="w-12 h-12 bg-primary/10 flex items-center justify-center text-primary border border-white/5"
                      style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
                    >
                      <ShieldAlert size={24} />
                    </div>
                    <div className="space-y-2 flex-1">
                      <p className="text-xs font-black uppercase tracking-[0.2em] text-white font-['Orbitron'] flex items-center gap-2">
                        <div className="w-1.5 h-1.5 bg-primary shadow-neon"></div>
                        Security Event Detected
                      </p>
                      <LogContent content={log.content} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-black text-gray-700">
                    <Clock size={12} />
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </div>
                </div>
              )) : (
                <div className="py-32 text-center opacity-30 font-black uppercase tracking-[0.3em] text-xs">No Recent Security Events</div>
              )}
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
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Security modifications detected</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button onClick={handleDiscard} className="btn-geometric btn-geometric-outline px-6 py-3 border-transparent hover:bg-transparent text-gray-500 hover:text-white">Discard</button>
                <button onClick={handleSave} disabled={saving} className="btn-geometric btn-geometric-primary px-8 py-3 flex items-center gap-2">
                  {saving ? <RotateCcw size={14} className="animate-spin" /> : <Save size={14} />} {saving ? 'Syncing...' : 'Save Protocols'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default AntiNuke;
