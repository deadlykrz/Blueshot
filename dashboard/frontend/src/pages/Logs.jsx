import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import axios from 'axios';
import { 
  FileText, 
  Search, 
  Filter, 
  RefreshCw, 
  Clock, 
  User, 
  ChevronRight,
  ShieldCheck,
  AlertTriangle,
  Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const Logs = () => {
  const { guildId } = useParams();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [activeTab, setActiveTab] = useState('bot'); // 'bot' or 'discord'
  const [discordLogs, setDiscordLogs] = useState([]);

  useEffect(() => {
    fetchLogs();
    fetchDiscordLogs();
  }, [guildId]);

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`/api/guild/${guildId}/logs`);
      setLogs(res.data);
    } catch (err) {} finally { setLoading(false); }
  };

  const fetchDiscordLogs = async () => {
    try {
      const res = await axios.get(`/api/guild/${guildId}/audit-logs`);
      setDiscordLogs(res.data);
    } catch (err) {}
  };

  const currentLogs = activeTab === 'bot' ? logs : discordLogs;

  const filteredLogs = currentLogs.filter(log => {
    const content = activeTab === 'bot' ? log.content : getDiscordActionText(log.action_type);
    const username = activeTab === 'bot' ? log.username : log.executor.username;
    return content.toLowerCase().includes(search.toLowerCase()) || 
           username.toLowerCase().includes(search.toLowerCase());
  });

  function getDiscordActionText(type) {
    const types = {
      1: 'GUILD_UPDATE', 10: 'CHANNEL_CREATE', 11: 'CHANNEL_UPDATE', 12: 'CHANNEL_DELETE',
      13: 'CHANNEL_OVERWRITE_CREATE', 14: 'CHANNEL_OVERWRITE_UPDATE', 15: 'CHANNEL_OVERWRITE_DELETE',
      20: 'MEMBER_KICK', 21: 'MEMBER_PRUNE', 22: 'MEMBER_BAN_ADD', 23: 'MEMBER_BAN_REMOVE',
      24: 'MEMBER_UPDATE', 25: 'MEMBER_ROLE_UPDATE', 26: 'MEMBER_MOVE', 27: 'MEMBER_DISCONNECT',
      28: 'BOT_ADD', 30: 'ROLE_CREATE', 31: 'ROLE_UPDATE', 32: 'ROLE_DELETE',
      40: 'INVITE_CREATE', 41: 'INVITE_UPDATE', 42: 'INVITE_DELETE',
      50: 'WEBHOOK_CREATE', 51: 'WEBHOOK_UPDATE', 52: 'WEBHOOK_DELETE',
      60: 'EMOJI_CREATE', 61: 'EMOJI_UPDATE', 62: 'EMOJI_DELETE',
      72: 'MESSAGE_DELETE', 73: 'MESSAGE_BULK_DELETE', 74: 'MESSAGE_PIN', 75: 'MESSAGE_UNPIN',
      80: 'INTEGRATION_CREATE', 81: 'INTEGRATION_UPDATE', 82: 'INTEGRATION_DELETE',
      83: 'STAGE_INSTANCE_CREATE', 84: 'STAGE_INSTANCE_UPDATE', 85: 'STAGE_INSTANCE_DELETE',
      90: 'STICKER_CREATE', 91: 'STICKER_UPDATE', 92: 'STICKER_DELETE',
      100: 'GUILD_SCHEDULED_EVENT_CREATE', 101: 'GUILD_SCHEDULED_EVENT_UPDATE', 102: 'GUILD_SCHEDULED_EVENT_DELETE',
      110: 'THREAD_CREATE', 111: 'THREAD_UPDATE', 112: 'THREAD_DELETE',
      121: 'APPLICATION_COMMAND_PERMISSION_UPDATE',
      140: 'GUILD_HOME_PAGE_UPDATE', 
      192: 'VOICE_CHANNEL_STATUS_DELETE',
      193: 'VOICE_CHANNEL_STATUS_UPDATE'
    };
    return types[type] || `UNKNOWN_EVENT (${type})`;
  }

  const getLogIcon = (log) => {
    if (activeTab === 'bot') {
        const content = log.content.toLowerCase();
        if (content.includes('delete') || content.includes('reset')) 
            return { icon: <AlertTriangle size={16} className="text-red-500" />, label: 'Destructive Action / Deletion' };
        if (content.includes('update') || content.includes('change')) 
            return { icon: <ShieldCheck size={16} className="text-primary" />, label: 'Configuration Update' };
        return { icon: <Info size={16} className="text-blue-400" />, label: 'General Information' };
    } else {
        const type = log.action_type;
        if ([20, 22, 12, 32].includes(type)) 
            return { icon: <AlertTriangle size={16} className="text-red-500" />, label: 'Administrative Removal / Deletion' };
        if ([10, 30, 28].includes(type)) 
            return { icon: <ShieldCheck size={16} className="text-primary" />, label: 'Structure Creation' };
        return { icon: <FileText size={16} className="text-blue-400" />, label: 'Discord Audit Record' };
    }
  };

  return (
    <div className="animate-in fade-in duration-700">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-10">
        <div>
          <h1 className="text-4xl font-black font-['Orbitron'] tracking-[0.2em] mb-2 text-white uppercase">Archive Sector</h1>
          <p className="text-gray-500 font-bold uppercase tracking-[0.3em] font-['Rajdhani']">
            {activeTab === 'bot' ? 'Internal Bot Audit Logs' : 'Official Discord Server Audit Logs'}
          </p>
        </div>
        <div className="flex gap-4">
            <button 
                onClick={() => setActiveTab('bot')}
                className={`px-6 py-3 font-black uppercase tracking-[0.2em] text-[10px] transition-all border ${activeTab === 'bot' ? 'bg-primary text-black border-primary' : 'bg-transparent text-gray-500 border-white/10 hover:border-white/20'}`}
                style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
            >
                Sentinel Core
            </button>
            <button 
                onClick={() => setActiveTab('discord')}
                className={`px-6 py-3 font-black uppercase tracking-[0.2em] text-[10px] transition-all border ${activeTab === 'discord' ? 'bg-primary text-black border-primary' : 'bg-transparent text-gray-500 border-white/10 hover:border-white/20'}`}
                style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
            >
                Discord Archive
            </button>
        </div>
      </div>

      {/* Stats Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
        {[
          { label: 'Total Events', value: logs.length, icon: FileText, color: 'text-primary' },
          { label: 'Security Alerts', value: logs.filter(l => l.content.toLowerCase().includes('security') || l.content.toLowerCase().includes('critical')).length, icon: AlertTriangle, color: 'text-red-500' },
          { label: 'Last Update', value: 'Live', icon: Clock, color: 'text-blue-400' }
        ].map((stat, i) => (
          <div key={i} className="bg-[#0a0a0a] border border-white/5 p-6 flex items-center justify-between relative overflow-hidden group">
            <div className="absolute top-0 left-0 w-[2px] h-full bg-primary/20 group-hover:bg-primary transition-colors"></div>
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.2em] text-gray-600 mb-2">{stat.label}</p>
              <p className={`text-2xl font-black font-['Orbitron'] ${stat.color}`}>{stat.value}</p>
            </div>
            <stat.icon className={`${stat.color} opacity-20`} size={40} />
          </div>
        ))}
      </div>

      {/* Filters & Search */}
      <div className="bg-[#0a0a0a] border border-white/5 p-6 mb-8 flex flex-col md:flex-row gap-6 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-600" size={18} />
          <input 
            type="text"
            placeholder="FILTER BY CONTENT OR OPERATOR..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/5 border border-white/10 p-4 pl-12 text-white font-bold uppercase tracking-[0.1em] text-xs outline-none focus:border-primary/50 transition-colors"
          />
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-[#0a0a0a] border border-white/5 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 bg-white/5">
                <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 w-16 text-center">Status</th>
                <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Timestamp</th>
                <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Operator</th>
                <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500">Activity Detail</th>
                <th className="p-6 text-[10px] font-black uppercase tracking-[0.2em] text-gray-500 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="border-b border-white/5 animate-pulse">
                    <td colSpan="5" className="p-6 h-16 bg-white/5"></td>
                  </tr>
                ))
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan="5" className="p-20 text-center">
                    <div className="flex flex-col items-center gap-4">
                      <FileText size={48} className="text-gray-800" />
                      <p className="text-gray-600 font-bold uppercase tracking-[0.3em]">No activity records found in sector</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log._id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                    <td className="p-6 text-center">
                        <div className="relative group/tooltip inline-block">
                            {(() => {
                                const { icon, label } = getLogIcon(log);
                                return (
                                    <>
                                        <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center mx-auto border border-white/10 group-hover:border-primary/50 transition-colors">
                                            {icon}
                                        </div>
                                        <div className="absolute bottom-full left-0 mb-2 px-3 py-1.5 bg-[#0a0a0a] border border-white/10 text-[9px] font-black text-white uppercase tracking-wider whitespace-nowrap opacity-0 group-hover/tooltip:opacity-100 transition-opacity pointer-events-none z-50 shadow-2xl">
                                            <div className="absolute bottom-[-4px] left-4 w-2 h-2 bg-[#0a0a0a] border-r border-b border-white/10 rotate-45"></div>
                                            {label}
                                        </div>
                                    </>
                                );
                            })()}
                        </div>
                    </td>
                    <td className="p-6">
                      <div className="flex items-center gap-3">
                        <Clock size={12} className="text-gray-600" />
                        <span className="text-[11px] font-bold text-gray-400 font-['Rajdhani']">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                    </td>
                    <td className="p-6">
                      <div className="flex items-center gap-3">
                        {activeTab === 'bot' ? (
                            <div className="w-6 h-6 bg-primary/20 flex items-center justify-center text-[10px] font-black text-primary">
                                {log.username.charAt(0).toUpperCase()}
                            </div>
                        ) : (
                            <div className="w-6 h-6 bg-white/10 overflow-hidden flex items-center justify-center">
                                {log.executor.avatar ? (
                                    <img src={`https://cdn.discordapp.com/avatars/${log.executor.id}/${log.executor.avatar}.png`} className="w-full h-full object-cover" />
                                ) : (
                                    <span className="text-[10px] font-black text-white">{log.executor.username.charAt(0)}</span>
                                )}
                            </div>
                        )}
                        <span className="text-xs font-black text-white uppercase tracking-wider">
                            {activeTab === 'bot' ? log.username : log.executor.username}
                        </span>
                      </div>
                    </td>
                    <td className="p-6">
                      <p className="text-xs font-bold text-gray-400 max-w-md line-clamp-1 group-hover:text-white transition-colors">
                        {activeTab === 'bot' ? log.content : getDiscordActionText(log.action_type)}
                      </p>
                    </td>
                    <td className="p-6 text-right">
                      <button className="p-2 hover:bg-primary/10 text-gray-600 hover:text-primary transition-all rounded border border-transparent hover:border-primary/20">
                        <ChevronRight size={16} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer info */}
      <div className="mt-8 p-6 bg-primary/5 border border-primary/10 flex items-center gap-4">
        <Info size={20} className="text-primary" />
        <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest leading-relaxed">
          System logs are stored for 30 days. Critical events are permanently archived in the primary database core.
        </p>
      </div>
    </div>
  );
};

export default Logs;
