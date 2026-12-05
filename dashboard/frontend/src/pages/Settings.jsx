import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { 
  Settings as SettingsIcon, 
  Terminal, 
  Globe, 
  Shield, 
  Activity, 
  Save, 
  RefreshCw, 
  ShieldAlert, 
  User, 
  Hash, 
  Trash2, 
  History,
  Clock,
  ExternalLink,
  Loader2,
  CheckCircle2
} from 'lucide-react';

const Settings = () => {
  const { guildId } = useParams();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  
  const [nickname, setNickname] = useState('');
  const [prefixes, setPrefixes] = useState([]);
  const [newPrefix, setNewPrefix] = useState('');
  const [logs, setLogs] = useState([]);

  const [selectedLog, setSelectedLog] = useState(null);

  useEffect(() => {
    fetchSettings();
    fetchLogs();
  }, [guildId]);

  const fetchSettings = async () => {
    try {
      const res = await axios.get(`/api/guild/${guildId}/settings`);
      setNickname(res.data.nickname);
      setPrefixes(res.data.prefixes || []);
    } catch (err) {
      console.error("Failed to fetch settings", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchLogs = async () => {
    try {
      const res = await axios.get(`/api/guild/${guildId}/logs`);
      setLogs(res.data || []);
    } catch (err) {
      console.error("Failed to fetch logs", err);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveStatus(null);
    try {
      await axios.post(`/api/guild/${guildId}/settings`, {
        nickname,
        prefixes
      });
      setSaveStatus('success');
      setTimeout(() => setSaveStatus(null), 3000);
      fetchSettings(); // Refresh to get the actual nickname after apply/reset
      fetchLogs(); // Refresh logs after saving settings
    } catch (err) {
      console.error("Failed to save settings", err);
      setSaveStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddPrefix = () => {
    if (newPrefix && !prefixes.includes(newPrefix)) {
      setPrefixes([...prefixes, newPrefix]);
      setNewPrefix('');
    }
  };

  const removePrefix = (p) => {
    setPrefixes(prefixes.filter(x => x !== p));
  };

  // User Name Resolver
  const ResolvedName = ({ userId }) => {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
      const fetchUser = async () => {
        try {
          const res = await axios.get(`/api/user/resolve/${userId}`);
          setUser(res.data);
        } catch (err) {
          console.error("Failed to resolve user", err);
        } finally {
          setLoading(false);
        }
      };
      fetchUser();
    }, [userId]);

    if (loading) return <div className="animate-pulse flex items-center gap-3"><div className="w-10 h-10 bg-white/5" style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}></div><div className="h-4 w-24 bg-white/5"></div></div>;

    const avatarUrl = user?.avatar ? `https://cdn.discordapp.com/avatars/${userId}/${user.avatar}.png` : `https://cdn.discordapp.com/embed/avatars/${parseInt(userId) % 5}.png`;

    return (
      <div className="flex items-center gap-4 bg-white/[0.02] border border-white/5 p-3 pr-6 transition-all hover:bg-white/[0.05]" style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}>
        <div 
          className="w-12 h-12 bg-black flex-shrink-0 relative overflow-hidden shadow-2xl border border-primary/20"
          style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
        >
          <img src={avatarUrl} className="w-full h-full object-cover" alt="" />
        </div>
        <div className="flex flex-col">
          <span className="text-sm font-black text-white uppercase font-['Orbitron'] tracking-tighter">{user?.global_name || user?.username || userId}</span>
          <span className="text-[10px] font-bold text-gray-600 font-['Rajdhani'] tracking-widest">{userId}</span>
        </div>
      </div>
    );
  };

  // Log Formatter for the modal
  const LogFormatter = ({ content }) => {
    if (!content) return null;
    
    // Clean up markdown bold
    const cleanContent = content.replace(/\*\*/g, '');
    
    // Split the content into logical sections
    const sections = {
      title: '',
      executor: '',
      action: '',
      reason: ''
    };

    if (cleanContent.includes('Antinuke Triggered')) {
      sections.title = 'Antinuke Triggered';
      const afterTitle = cleanContent.replace('Antinuke Triggered', '');
      
      const executorMatch = afterTitle.match(/Executor:\s*(<@\d+>)/);
      // Use a more reliable split for action/reason
      const actionParts = afterTitle.split(/Action:|Reason:/);
      
      if (executorMatch) sections.executor = executorMatch[1];
      if (actionParts.length >= 2) sections.action = actionParts[1].trim();
      if (actionParts.length >= 3) sections.reason = actionParts[2].trim();
    } else {
      sections.title = cleanContent.includes('Used command:') ? 'Command Execution' : 'System Event';
      sections.action = cleanContent;
    }

    return (
      <div className="space-y-6">
        {sections.title && (
          <div className="flex items-center gap-3 border-b border-white/5 pb-4">
            <div className="w-2 h-2 bg-primary shadow-neon"></div>
            <span className="text-sm font-black uppercase tracking-[0.3em] text-white font-['Orbitron']">{sections.title}</span>
          </div>
        )}

        <div className="space-y-6">
          {sections.executor && (
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em] font-['Orbitron']">Executor</span>
              <ResolvedName userId={sections.executor.match(/\d+/)[0]} />
            </div>
          )}

          {sections.action && (
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em] font-['Orbitron']">Action Taken</span>
              <div className="p-4 bg-white/5 border-l-2 border-primary text-xs font-bold text-gray-300 leading-relaxed font-['Orbitron']">
                {sections.action}
              </div>
            </div>
          )}

          {sections.reason && (
            <div className="flex flex-col gap-2">
              <span className="text-[10px] font-black text-primary uppercase tracking-[0.2em] font-['Orbitron']">Reason</span>
              <div className="p-4 bg-red-500/5 border-l-2 border-red-500/50 text-xs font-bold text-red-400 leading-relaxed uppercase tracking-wider font-['Orbitron']">
                {sections.reason}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loading) return (
    <div className="h-[60vh] flex items-center justify-center">
      <Loader2 className="text-primary animate-spin" size={48} />
    </div>
  );

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-['Orbitron'] tracking-[0.2em] mb-2 uppercase">
            Bot <span className="text-primary glow-text">Settings</span>
          </h1>
          <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.3em] font-['Rajdhani'] opacity-60">Identity & Protocol Configuration</p>
        </div>
        
        <button 
          onClick={handleSave}
          disabled={saving}
          className={`btn-geometric ${saveStatus === 'success' ? 'bg-emerald-500/20 text-emerald-500 border-emerald-500/50' : 'btn-geometric-primary'} px-8 py-4 flex items-center gap-2 transition-all`}
        >
          {saving ? <Loader2 size={16} className="animate-spin" /> : saveStatus === 'success' ? <CheckCircle2 size={16} /> : <Save size={16} />}
          {saving ? 'Synchronizing...' : saveStatus === 'success' ? 'Protocol Updated' : 'Save Changes'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-10">
        <div className="xl:col-span-2 space-y-10">
          <div className="glass-card p-10 space-y-8">
            <h3 className="text-xl font-black uppercase tracking-widest flex items-center gap-3 font-['Orbitron']">
              <User size={24} className="text-primary" /> Identity
            </h3>
            
            <div className="space-y-4">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-500 font-['Orbitron']">Bot Nickname</label>
                <p className="text-[10px] text-gray-600 font-bold uppercase">Set the bot's display name in this server.</p>
              </div>
              <div className="flex gap-4">
                <input 
                  type="text" 
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Loading Nickname..."
                  className="flex-1 bg-white/5 border border-white/5 py-4 px-6 text-sm font-bold font-['Orbitron'] text-white outline-none focus:border-primary/20 transition-all"
                  style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
                />
                <div className="flex gap-2">
                  <button 
                    onClick={handleSave}
                    className="px-6 bg-primary text-black font-black uppercase text-[10px] tracking-widest font-['Orbitron'] hover:bg-primary/80 transition-all" 
                    style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
                  >
                    Apply
                  </button>
                  <button 
                    onClick={() => { setNickname(''); handleSave(); }}
                    className="px-6 bg-white/5 border border-white/10 text-white/40 font-black uppercase text-[10px] tracking-widest font-['Orbitron'] hover:bg-white/10 transition-all" 
                    style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>

            <div className="space-y-6 pt-6 border-t border-white/5">
              <div className="flex flex-col gap-2">
                <label className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-500 font-['Orbitron']">Custom Prefixes</label>
                <p className="text-[10px] text-gray-600 font-bold uppercase">Set one or more prefixes for text commands.</p>
              </div>
              
              <div className="flex gap-4">
                <input 
                  type="text" 
                  placeholder="Enter a prefix..."
                  value={newPrefix}
                  onChange={(e) => setNewPrefix(e.target.value)}
                  className="flex-1 bg-white/5 border border-white/5 py-4 px-6 text-sm font-bold font-['Orbitron'] text-white outline-none focus:border-primary/20 transition-all"
                  style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
                />
                <button 
                  onClick={handleAddPrefix}
                  className="px-6 bg-primary text-black font-black uppercase text-[10px] tracking-widest font-['Orbitron'] hover:bg-primary/80 transition-all" 
                  style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
                >
                  Add
                </button>
              </div>

              <div className="space-y-2">
                {prefixes.map(p => (
                  <div key={p} className="flex items-center justify-between p-4 bg-white/5 border border-white/5 group hover:bg-white/10 transition-all">
                    <span className="text-sm font-black font-['Orbitron'] text-primary">{p}</span>
                    <button onClick={() => removePrefix(p)} className="text-gray-600 hover:text-red-500 transition-colors">
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-6 border-t border-white/5">
              <h4 className="text-xs font-black uppercase tracking-widest font-['Orbitron'] mb-2">Blueshot Premium</h4>
              <p className="text-[10px] text-gray-600 font-bold uppercase">Status: <span className="text-gray-500">Not active, </span> <a href="#" className="text-primary hover:underline">get it on Premium</a></p>
            </div>
          </div>
        </div>

        <div className="space-y-10">
          <div className="glass-card p-10 space-y-8 h-full">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-black uppercase tracking-widest flex items-center gap-3 font-['Orbitron']">
                <History size={20} className="text-primary" /> Recent Actions
              </h3>
              <button onClick={fetchLogs} className="text-primary hover:rotate-180 transition-all duration-500">
                <RefreshCw size={14} />
              </button>
            </div>

            <div className="space-y-4">
              <div className="flex items-center gap-4 text-[9px] font-black uppercase tracking-widest text-gray-600 border-b border-white/5 pb-2">
                <span className="w-16">Executed</span>
                <span className="flex-1">Username</span>
                <span className="w-24 text-right">Action</span>
              </div>
              
              <div className="space-y-3 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
                {logs.length > 0 ? logs.map((log, i) => (
                  <div 
                    key={i} 
                    onClick={() => setSelectedLog(log)}
                    className="flex items-center gap-4 group cursor-pointer hover:bg-white/5 p-2 -mx-2 transition-all border border-transparent hover:border-white/5"
                  >
                    <span className="w-16 text-[9px] font-bold text-gray-600 font-['Rajdhani']">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    <span className="flex-1 text-[10px] font-black text-white/80 group-hover:text-primary transition-colors truncate">
                      {log.username}
                    </span>
                    <span className="w-24 text-right text-[9px] font-bold text-gray-500 uppercase tracking-tighter truncate group-hover:text-gray-300">
                      {log.content.replace('Used command: ', '').replace(/\*\*/g, '')}
                    </span>
                  </div>
                )) : (
                  <div className="flex flex-col items-center justify-center py-20 text-center opacity-20">
                    <Clock size={32} className="mb-4" />
                    <p className="text-[10px] font-black uppercase tracking-widest">No matching records</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Log Detail Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm animate-in fade-in duration-300">
          <div 
            className="w-full max-w-lg bg-[#080808] border border-primary/20 p-8 shadow-2xl relative"
            style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
          >
            <button 
              onClick={() => setSelectedLog(null)}
              className="absolute top-6 right-6 text-gray-500 hover:text-primary transition-colors"
            >
              <Trash2 size={20} />
            </button>

            <div className="space-y-8">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-primary/10 border border-primary/20 text-primary" style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}>
                  <History size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black uppercase tracking-tighter font-['Orbitron']">Action Detail</h3>
                  <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">Captured from System Matrix</p>
                </div>
              </div>

              <div className="space-y-6">
                <div className="p-6 bg-white/5 border border-white/5">
                  <LogFormatter content={selectedLog.content} />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-white/5 border border-white/5 space-y-1">
                    <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">Operator</p>
                    <p className="text-xs font-black text-white uppercase truncate">{selectedLog.username}</p>
                  </div>
                  <div className="p-4 bg-white/5 border border-white/5 space-y-1">
                    <p className="text-[8px] font-black text-gray-600 uppercase tracking-widest">Time Signature</p>
                    <p className="text-xs font-black text-white uppercase">
                      {new Date(selectedLog.timestamp).toLocaleString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </p>
                  </div>
                </div>
              </div>

              <button 
                onClick={() => setSelectedLog(null)}
                className="w-full btn-geometric btn-geometric-primary py-4 text-[10px]"
              >
                Close Terminal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settings;
