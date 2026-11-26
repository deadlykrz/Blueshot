import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import {
  Fingerprint,
  Plus,
  Trash2,
  Hash,
  MessageSquare,
  ShieldCheck,
  AlertCircle,
  Save,
  Smile,
  ChevronDown,
  Info,
  X,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const ReactionRoles = () => {
  const { guildId } = useParams();
  const [activeTab, setActiveTab] = useState('ADD'); // 'ADD' or 'CREATE'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reactionRoles, setReactionRoles] = useState({});
  const [roles, setRoles] = useState([]);
  const [channels, setChannels] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [createForm, setCreateForm] = useState({
    channelId: '',
    title: '',
    description: '',
    color: '#00ffff',
    thumbnail: '',
    image: '',
    reactions: [] // { emoji: '', roleId: '' }
  });

  // New RR Form
  const [newRR, setNewRR] = useState({
    messageId: '',
    channelId: '',
    emoji: '',
    roleId: ''
  });

  useEffect(() => {
    fetchData();
  }, [guildId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [rrRes, rolesRes, channelsRes] = await Promise.all([
        axios.get(`/api/guild/${guildId}/reactionroles`),
        axios.get(`/api/guild/${guildId}/roles`),
        axios.get(`/api/guild/${guildId}/channels?type=text`)
      ]);

      setReactionRoles(rrRes.data);
      setRoles(rolesRes.data.filter(r => r.name !== '@everyone'));
      setChannels(channelsRes.data);
    } catch (err) {
      console.error('Failed to fetch reaction roles:', err);
      setError('Failed to sync with neural core. Connectivity lost.');
    } finally {
      setLoading(false);
    }
  };

  const syncReactions = async () => {
    try {
      await axios.post(`/api/guild/${guildId}/reactionroles/sync`);
    } catch (err) {
      console.error('Sync trigger failed:', err);
    }
  };

  const handleAddRR = async (e) => {
    e.preventDefault();
    if (!newRR.messageId || !newRR.emoji || !newRR.roleId || !newRR.channelId) {
      setError('All synchronization parameters are required.');
      return;
    }

    try {
      setSaving(true);
      await axios.post(`/api/guild/${guildId}/reactionroles`, newRR);
      setSuccess('Reaction Role uplinked successfully.');
      setShowAddModal(false);
      setNewRR({ messageId: '', channelId: '', emoji: '', roleId: '' });
      fetchData();
      await syncReactions();
    } catch (err) {
      setError('Failed to establish reaction mapping.');
    } finally {
      setSaving(false);
      setTimeout(() => setSuccess(''), 3000);
    }
  };

  const handleEditRR = (messageId, emoji, channelId, roleId) => {
    setNewRR({
      messageId,
      channelId,
      emoji,
      roleId
    });
    setShowAddModal(true);
  };

  const handleDeleteRR = async (messageId, emoji) => {
    try {
      await axios.delete(`/api/guild/${guildId}/reactionroles/${messageId}/${emoji}`);
      setSuccess('Mapping purged from memory.');
      fetchData();
      await syncReactions();
    } catch (err) {
      setError('Failed to purge mapping.');
    } finally {
      setTimeout(() => setSuccess(''), 3000);
    }
  };

  const handleCreateRR = async (e) => {
    e.preventDefault();
    if (!createForm.channelId || !createForm.description || createForm.reactions.length === 0) {
      setError('Vector specifications incomplete. Channel, description, and at least one mapping required.');
      return;
    }

    try {
      setSaving(true);
      await axios.post(`/api/guild/${guildId}/reactionroles/create`, createForm);
      setSuccess('Reaction Message dispatched and linked.');
      setShowAddModal(false);
      setCreateForm({ channelId: '', title: '', description: '', color: '#00ffff', reactions: [] });
      fetchData();
      await syncReactions();
    } catch (err) {
      setError('Failed to deploy reaction vector.');
    } finally {
      setSaving(false);
      setTimeout(() => setSuccess(''), 3000);
    }
  };

  const addReactionToCreate = () => {
    setCreateForm({
      ...createForm,
      reactions: [...createForm.reactions, { emoji: '', roleId: '' }]
    });
  };

  const removeReactionFromCreate = (index) => {
    const next = [...createForm.reactions];
    next.splice(index, 1);
    setCreateForm({ ...createForm, reactions: next });
  };

  if (loading) return (
    <div className="flex items-center justify-center h-[60vh]">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin shadow-neon"></div>
    </div>
  );

  return (
    <div className="space-y-10 animate-in fade-in duration-700">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 bg-primary/10 border border-primary/20 shadow-neon-sm" style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}>
              <Fingerprint className="text-primary" size={24} />
            </div>
            <h1 className="text-4xl font-black font-['Orbitron'] tracking-[0.1em] text-white uppercase">Reaction Roles</h1>
          </div>
          <p className="text-gray-500 font-bold uppercase tracking-[0.2em] font-['Rajdhani'] max-w-2xl">
            Establish automated role assignment protocols triggered by user interactions with specific message vectors.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <div className="flex bg-white/5 border border-white/10 p-1" style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}>
            {['ADD', 'CREATE'].map(m => (
              <button
                key={m}
                onClick={() => setActiveTab(m)}
                className={`px-6 py-2 text-[10px] font-black uppercase tracking-widest transition-all ${activeTab === m ? 'bg-primary text-black' : 'text-gray-500 hover:text-white'}`}
              >
                {m === 'ADD' ? 'Existing Message' : 'New Message'}
              </button>
            ))}
          </div>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-geometric btn-geometric-primary px-8 py-4 flex items-center justify-center gap-3 group"
          >
            <Plus size={18} className="group-hover:rotate-90 transition-transform duration-500" />
            <span>{activeTab === 'ADD' ? 'Add Mapping' : 'Create Message'}</span>
          </button>
        </div>
      </div>

      {/* Status Messages */}
      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-4 bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-black uppercase tracking-widest flex items-center gap-3">
            <AlertCircle size={16} /> {error}
          </motion.div>
        )}
        {success && (
          <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="p-4 bg-primary/10 border border-primary/20 text-primary text-xs font-black uppercase tracking-widest flex items-center gap-3 shadow-neon-sm">
            <ShieldCheck size={16} /> {success}
          </motion.div>
        )}
      </AnimatePresence>

      {/* RR Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {Object.entries(reactionRoles).length === 0 ? (
          <div className="col-span-full py-20 flex flex-col items-center justify-center bg-white/5 border border-dashed border-white/10 rounded-lg text-center">
            <Fingerprint size={48} className="text-gray-600 mb-4 opacity-20" />
            <p className="text-gray-500 font-black uppercase tracking-[0.2em] text-xs font-['Orbitron']">No Active Mappings Detected</p>
          </div>
        ) : (
          Object.entries(reactionRoles).map(([messageId, data]) => (
            <div
              key={messageId}
              className="bg-[#0a0a0a] border border-white/5 relative overflow-hidden group hover:border-primary/30 transition-all duration-500 shadow-xl"
              style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
            >
              {/* Card Header */}
              <div className="p-6 border-b border-white/5 bg-white/5 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-black border border-white/10">
                    <MessageSquare size={16} className="text-primary" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-0.5">Vector Source</p>
                    <p className="text-xs font-bold text-white font-['Orbitron']">MSG ID: {messageId}</p>
                  </div>
                </div>
                <div className="px-3 py-1 bg-primary/10 border border-primary/20 text-[9px] font-black text-primary uppercase tracking-widest">
                  {channels.find(c => c.id === data.channelId)?.name || 'Unknown Sector'}
                </div>
              </div>

              {/* Card Body - Reaction List */}
              <div className="p-6 space-y-4">
                {Object.entries(data.reactions).map(([emoji, roleId]) => (
                  <div key={emoji} className="flex items-center justify-between p-3 bg-white/5 border border-white/5 group/item hover:bg-white/10 transition-colors">
                    <div className="flex items-center gap-4">
                      <div className="text-2xl w-10 h-10 flex items-center justify-center bg-black border border-white/5 overflow-hidden">
                        {emoji.match(/^\d+$/) ? (
                          <img
                            src={`https://cdn.discordapp.com/emojis/${emoji}.png?size=64`}
                            className="w-full h-full object-contain p-1"
                            alt="emoji"
                            onError={(e) => {
                              e.target.src = `https://cdn.discordapp.com/emojis/${emoji}.gif?size=64`;
                            }}
                          />
                        ) : emoji}
                      </div>
                      <ChevronDown size={14} className="text-gray-600" />
                      <div className="flex items-center gap-3">
                        <div className="w-2 h-2 rounded-full bg-primary shadow-neon"></div>
                        <span className="text-xs font-bold text-white uppercase tracking-wider font-['Rajdhani']">
                          {roles.find(r => r.id === roleId)?.name || 'DELETED_ROLE'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleEditRR(messageId, emoji, data.channelId, roleId)}
                        className="p-2 text-primary/40 hover:text-primary transition-colors hover:bg-primary/10"
                        title="Edit Mapping"
                      >
                        <Hash size={14} />
                      </button>
                      <button
                        onClick={() => handleDeleteRR(messageId, emoji)}
                        className="p-2 text-red-500/40 hover:text-red-500 transition-colors hover:bg-red-500/10"
                        title="Delete Mapping"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add RR Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 backdrop-blur-md bg-black/60">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className={`w-full ${activeTab === 'ADD' ? 'max-w-xl' : 'max-w-6xl'} bg-[#0a0a0a] border border-white/10 shadow-2xl relative transition-all duration-500 overflow-hidden`}
              style={{ clipPath: 'polygon(30px 0, 100% 0, 100% calc(100% - 30px), calc(100% - 30px) 100%, 0 100%, 0 30px)' }}
            >
              <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/5">
                <div className="flex items-center gap-4">
                  <Fingerprint className="text-primary" size={20} />
                  <h2 className="text-xl font-black font-['Orbitron'] uppercase tracking-widest text-white">
                    {activeTab === 'ADD' ? 'Initialize Mapping' : 'Establish Reaction Vector'}
                  </h2>
                </div>
                <button onClick={() => setShowAddModal(false)} className="text-gray-500 hover:text-white transition-colors">
                  <X size={20} />
                </button>
              </div>

              {activeTab === 'ADD' ? (
                <form onSubmit={handleAddRR} className="p-8 space-y-6 max-h-[70vh] overflow-y-auto custom-scrollbar">
                    {/* ADD Mode Fields */}
                    <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Detection Sector (Channel)</label>
                        <select 
                            value={newRR.channelId}
                            onChange={(e) => setNewRR({ ...newRR, channelId: e.target.value })}
                            className="matrix-select"
                        >
                            <option value="">Select Target Channel</option>
                            {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                        </select>
                    </div>

                    <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Message Vector ID</label>
                        <div className="relative">
                            <Hash size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600" />
                            <input 
                                type="text" placeholder="Enter Snowflake ID" value={newRR.messageId}
                                onChange={(e) => setNewRR({...newRR, messageId: e.target.value})}
                                className="w-full bg-white/5 border border-white/10 p-4 pl-12 text-white font-bold outline-none focus:border-primary/50"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                        <div>
                            <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Trigger Emoji</label>
                            <input 
                                type="text" placeholder="🔥" value={newRR.emoji}
                                onChange={(e) => setNewRR({...newRR, emoji: e.target.value})}
                                className="w-full bg-white/5 border border-white/10 p-4 text-white font-bold outline-none focus:border-primary/50"
                            />
                        </div>
                        <div>
                            <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Assignment Role</label>
                            <select 
                                value={newRR.roleId}
                                onChange={(e) => setNewRR({...newRR, roleId: e.target.value})}
                                className="matrix-select"
                            >
                                <option value="">Select Role</option>
                                {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                            </select>
                        </div>
                    </div>

                    <button type="submit" disabled={saving} className="w-full btn-geometric btn-geometric-primary py-4 flex items-center justify-center gap-3 font-black tracking-widest">
                        {saving ? <RefreshCw className="animate-spin" size={18} /> : <Save size={18} />}
                        <span>CONFIRM MAPPING</span>
                    </button>
                </form>
              ) : (
                <div className="flex flex-col lg:flex-row max-h-[85vh]">
                    {/* LEFT: Config */}
                    <div className="flex-1 p-8 space-y-6 overflow-y-auto custom-scrollbar border-r border-white/5 bg-black/20">
                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Target Sector</label>
                                <select 
                                    value={createForm.channelId}
                                    onChange={(e) => setCreateForm({...createForm, channelId: e.target.value})}
                                    className="matrix-select"
                                >
                                    <option value="">Select Channel</option>
                                    {channels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Accent Color</label>
                                <div className="flex gap-2">
                                    <input 
                                        type="color" value={createForm.color} 
                                        onChange={(e) => setCreateForm({...createForm, color: e.target.value})}
                                        className="w-10 h-10 bg-transparent border-none cursor-pointer"
                                    />
                                    <input 
                                        type="text" value={createForm.color} 
                                        onChange={(e) => setCreateForm({...createForm, color: e.target.value})}
                                        className="flex-1 bg-white/5 border border-white/10 p-2 text-[10px] text-white font-black uppercase tracking-widest"
                                    />
                                </div>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Embed Title</label>
                                <input 
                                    type="text" placeholder="Reaction Menu Title..." 
                                    value={createForm.title} onChange={(e) => setCreateForm({...createForm, title: e.target.value})}
                                    className="w-full bg-white/5 border border-white/10 p-3 text-xs text-white font-bold outline-none focus:border-primary/50"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Vector Description</label>
                                <textarea 
                                    placeholder="Describe the roles or instructions..." 
                                    value={createForm.description} onChange={(e) => setCreateForm({...createForm, description: e.target.value})}
                                    className="w-full h-24 bg-white/5 border border-white/10 p-3 text-xs text-white font-bold outline-none focus:border-primary/50 resize-none"
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-6">
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Thumbnail URL</label>
                                <input 
                                    type="text" placeholder="https://..." 
                                    value={createForm.thumbnail} onChange={(e) => setCreateForm({...createForm, thumbnail: e.target.value})}
                                    className="w-full bg-white/5 border border-white/10 p-3 text-xs text-white font-bold outline-none focus:border-primary/50"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-2 block">Banner Image URL</label>
                                <input 
                                    type="text" placeholder="https://..." 
                                    value={createForm.image} onChange={(e) => setCreateForm({...createForm, image: e.target.value})}
                                    className="w-full bg-white/5 border border-white/10 p-3 text-xs text-white font-bold outline-none focus:border-primary/50"
                                />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="flex items-center justify-between border-b border-white/5 pb-2">
                                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">Reaction Mappings</label>
                                <button type="button" onClick={addReactionToCreate} className="text-[9px] font-black text-primary uppercase tracking-[0.2em] hover:text-white transition-colors">+ Add Entry</button>
                            </div>
                            <div className="space-y-2">
                                {createForm.reactions.map((r, i) => (
                                    <motion.div initial={{ x: -10, opacity: 0 }} animate={{ x: 0, opacity: 1 }} key={i} className="flex gap-2 items-center bg-white/[0.02] p-2 border border-white/5">
                                        <input 
                                            type="text" placeholder="🔥" value={r.emoji}
                                            onChange={(e) => {
                                                const next = [...createForm.reactions];
                                                next[i].emoji = e.target.value;
                                                setCreateForm({...createForm, reactions: next});
                                            }}
                                            className="w-12 bg-black border border-white/10 p-2 text-xs text-center font-bold text-white outline-none focus:border-primary/50"
                                        />
                                        <select 
                                            value={r.roleId}
                                            onChange={(e) => {
                                                const next = [...createForm.reactions];
                                                next[i].roleId = e.target.value;
                                                setCreateForm({...createForm, reactions: next});
                                            }}
                                            className="matrix-select flex-1"
                                        >
                                            <option value="">Select Role</option>
                                            {roles.map(role => <option key={role.id} value={role.id}>{role.name}</option>)}
                                        </select>
                                        <button type="button" onClick={() => removeReactionFromCreate(i)} className="p-2 text-red-500 hover:bg-red-500/10 transition-colors">
                                            <Trash2 size={14} />
                                        </button>
                                    </motion.div>
                                ))}
                            </div>
                        </div>

                        <button 
                            onClick={handleCreateRR}
                            disabled={saving}
                            className="w-full btn-geometric btn-geometric-primary py-5 flex items-center justify-center gap-4 text-xs tracking-[0.3em] font-black"
                        >
                            {saving ? <RefreshCw className="animate-spin" size={20} /> : <Save size={20} />}
                            <span>DEPLOY REACTION VECTOR</span>
                        </button>
                    </div>

                    {/* RIGHT: Preview */}
                    <div className="hidden lg:block w-[400px] bg-[#050505] p-8 border-l border-white/5 overflow-y-auto">
                        <div className="sticky top-0 space-y-6">
                            <div className="flex items-center justify-between">
                                <h3 className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-600 font-['Orbitron']">Live Vector Preview</h3>
                                <div className="flex gap-1">
                                    <div className="w-1.5 h-1.5 rounded-full bg-red-500/20" />
                                    <div className="w-1.5 h-1.5 rounded-full bg-yellow-500/20" />
                                    <div className="w-1.5 h-1.5 rounded-full bg-green-500/20" />
                                </div>
                            </div>

                            <div className="bg-[#0f0f0f] border-l-4 overflow-hidden shadow-2xl" style={{ borderColor: createForm.color }}>
                                <div className="p-6 space-y-4">
                                    <div className="flex items-start gap-4">
                                        <div className="w-8 h-8 bg-primary/10 flex items-center justify-center flex-shrink-0" style={{ clipPath: 'polygon(5px 0, 100% 0, 100% calc(100% - 5px), calc(100% - 5px) 100%, 0 100%, 0 5px)' }}>
                                            <Fingerprint size={16} className="text-primary opacity-50" />
                                        </div>
                                        <div className="space-y-1 flex-1">
                                            <p className="text-[11px] font-black font-['Orbitron'] text-white">Viora Sentinel <span className="ml-1 px-1 py-0.5 bg-primary text-black text-[7px] uppercase font-black">Bot</span></p>
                                            
                                            <div className="mt-2 p-4 border border-white/5 bg-black/40 rounded-sm relative">
                                                {createForm.thumbnail && (
                                                    <img src={createForm.thumbnail} className="absolute top-4 right-4 w-12 h-12 object-cover rounded-sm border border-white/10" onError={(e) => e.target.style.display = 'none'} />
                                                )}
                                                <div className="space-y-2 pr-14">
                                                    {createForm.title && <h4 className="text-[12px] font-black text-white tracking-wider">{createForm.title}</h4>}
                                                    <p className="text-[11px] text-gray-400 font-medium leading-relaxed whitespace-pre-wrap">{createForm.description || 'Initialize description vector...'}</p>
                                                </div>
                                                {createForm.image && (
                                                    <div className="mt-3 w-full h-32 bg-white/5 border border-white/10 overflow-hidden">
                                                        <img src={createForm.image} className="w-full h-full object-cover opacity-60" onError={(e) => e.target.style.display = 'none'} />
                                                    </div>
                                                )}
                                            </div>

                                            {/* Reaction Preview */}
                                            <div className="flex flex-wrap gap-1 mt-2">
                                                {createForm.reactions.map((r, i) => r.emoji && (
                                                    <div key={i} className="px-2 py-1 bg-white/5 border border-white/10 flex items-center gap-1.5 rounded-md">
                                                        <span className="text-xs">{r.emoji}</span>
                                                        <span className="text-[9px] font-bold text-gray-600">1</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <div className="p-4 bg-primary/5 border border-primary/20 flex gap-3 shadow-neon-sm">
                                <Info size={14} className="text-primary flex-shrink-0 mt-0.5" />
                                <p className="text-[9px] font-bold text-primary/80 uppercase leading-relaxed tracking-wider">
                                    The vector will be deployed to <span className="text-white">#{channels.find(c => c.id === createForm.channelId)?.name || 'sector-null'}</span> upon synchronization.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ReactionRoles;
