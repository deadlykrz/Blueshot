import React, { useState, useEffect } from 'react';
import {
  Users, Server, Activity, ShieldCheck, Zap, MessageSquare,
  ChevronRight, RefreshCw, Terminal, Cpu, HardDrive, Network,
  AlertCircle, LayoutDashboard, Globe, Music, Play, Pause, SkipForward
} from 'lucide-react';
import { motion } from 'framer-motion';
import axios from 'axios';

const MetricCard = ({ icon: Icon, label, value, color, delay }) => (
  <motion.div
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay }}
    className="glass-card p-8 group relative overflow-hidden"
  >
    <div className="absolute top-0 right-0 w-32 h-32 -mr-16 -mt-16 bg-white/5 blur-3xl group-hover:bg-primary/10 transition-colors"></div>
    <div className="flex items-center gap-5 relative z-10">
      <div
        className="p-4 bg-white/5 text-primary group-hover:scale-110 transition-transform duration-500"
        style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
      >
        <Icon size={28} />
      </div>
      <div>
        <h3 className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-0.5">{label}</h3>
        <p className="text-3xl font-black font-['Orbitron'] tracking-tighter text-white group-hover:text-primary transition-colors whitespace-nowrap">
          {value}
        </p>
      </div>
    </div>
  </motion.div>
);

const HealthBar = ({ label, value, color, icon: Icon }) => (
  <div className="space-y-3">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Icon size={14} className="text-primary" />
        <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">{label}</span>
      </div>
      <span className="text-[10px] font-black text-primary font-['Orbitron']">{value || 0}%</span>
    </div>
    <div className="h-1.5 bg-white/5 relative border border-white/5 rounded-full overflow-hidden">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${value || 0}%` }}
        transition={{ duration: 1, ease: "easeOut" }}
        className="h-full bg-primary shadow-neon-sm rounded-full"
      />
    </div>
  </div>
);

const Dashboard = ({ user, botUser }) => {
  const [stats, setStats] = useState({
    guilds: 0,
    users: 0,
    uptime: '0h 0m',
    cpu: 0,
    latency: 0,
    commandUsage: { total: 0, daily: [] },
    activePlayers: 0
  });

  const [musicState, setMusicState] = useState(null);

  useEffect(() => {
    fetchStats();
    const statsInterval = setInterval(fetchStats, 30000);
    return () => clearInterval(statsInterval);
  }, []);

  const formatUptime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0h 0mins';
    const d = Math.floor(seconds / (3600 * 24));
    const h = Math.floor((seconds % (3600 * 24)) / 3600);
    const m = Math.floor((seconds % 3600) / 60);

    const parts = [];
    if (d > 0) parts.push(`${d}d`);
    parts.push(`${h}h`);
    parts.push(`${m}mins`);
    return parts.join(' ');
  };

  const fetchStats = async () => {
    try {
      const res = await axios.get('/api/bot/stats');
      const data = res.data;
      data.uptime = formatUptime(data.uptime);
      setStats(data);
    } catch (err) {
      console.error("Failed to fetch stats", err);
    }
  };

  return (
    <div className="space-y-10 animate-in fade-in duration-700 pb-20">
      {/* Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-['Orbitron'] tracking-[0.2em] mb-2 uppercase">
            Control <span className="text-primary glow-text">Panel</span>
          </h1>
          <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.3em] font-['Rajdhani'] opacity-60">System Overview & Live Defense Metrics</p>
        </div>

        <div className="flex items-center gap-4 p-2 bg-white/5 border border-white/5">
          <button
            onClick={fetchStats}
            className="btn-geometric btn-geometric-primary px-8 py-3 flex items-center gap-3"
          >
            <RefreshCw size={14} /> Global Sync
          </button>
        </div>
      </div>

      {/* Primary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <MetricCard icon={Server} label="Total Servers" value={stats.guilds} color="primary" delay={0.1} />
        <MetricCard icon={Users} label="Total Users" value={(stats.users || 0).toLocaleString()} color="blue" delay={0.2} />
        <MetricCard icon={Activity} label="System Uptime" value={stats.uptime} color="emerald" delay={0.3} />
        <MetricCard icon={Zap} label="Daily Commands" value={stats.commandUsage?.daily?.[new Date().toISOString().split('T')[0]] || 0} color="amber" delay={0.4} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* System Protection Matrix */}
        <div className="lg:col-span-2 glass-card p-10 space-y-10 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 blur-[100px] -mr-32 -mt-32"></div>

          <div className="flex items-center justify-between relative z-10">
            <div className="space-y-2">
              <h3 className="text-xl font-black uppercase tracking-widest flex items-center gap-3">
                <ShieldCheck size={24} className="text-primary" /> System Protection Matrix
              </h3>
              <p className="text-[10px] font-bold text-gray-500 uppercase tracking-[0.2em]">Active Defense Protocols & Integrity Status</p>
            </div>
            <div className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 border border-emerald-500/20">
              <div className="w-2 h-2 bg-emerald-500 animate-pulse"></div>
              <span className="text-[10px] font-black text-emerald-500 uppercase tracking-widest font-['Orbitron']">Shields Operational</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 relative z-10">
            {[
              { id: 'antinuke', name: 'Anti-Nuke Protection', desc: 'Prevents unauthorized server destruction', status: 'Optimal', integrity: 100, color: 'primary' },
              { id: 'raid', name: 'Raid Shield', desc: 'Global threat detection & mass join prevention', status: 'Active', integrity: 98, color: 'blue' },
              { id: 'automod', name: 'Intelligent Auto-Mod', desc: 'AI-powered content & spam filtering', status: 'Online', integrity: 100, color: 'emerald' },
              { id: 'whitelist', name: 'Security Whitelist', desc: 'Verified staff & owner authorization', status: 'Secured', integrity: 100, color: 'amber' },
            ].map((module, i) => (
              <motion.div
                key={module.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.1 }}
                className="p-6 bg-white/5 border border-white/5 hover:bg-white/10 transition-all cursor-pointer group/module"
                style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-[10px] font-black uppercase tracking-widest text-primary">{module.status}</span>
                  <span className="text-[10px] font-black text-gray-500">{module.integrity}% Integrity</span>
                </div>
                <h4 className="font-black text-white uppercase tracking-wider mb-1 group-hover/module:text-primary transition-colors font-['Orbitron'] text-[11px]">{module.name}</h4>
                <p className="text-[10px] text-gray-500 font-medium leading-relaxed">{module.desc}</p>

                <div className="mt-4 h-1 bg-white/5 overflow-hidden rounded-full">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${module.integrity}%` }}
                    className="h-full bg-primary shadow-neon-sm rounded-full"
                  />
                </div>
              </motion.div>
            ))}
          </div>

          <div className="pt-8 border-t border-white/5 flex items-center justify-between relative z-10">
            <div className="flex items-center gap-6">
              <div className="flex flex-col">
                <span className="text-[8px] font-black text-gray-600 uppercase tracking-widest mb-1">Threat Level</span>
                <span className="text-xs font-black text-emerald-500 uppercase">Minimal</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] font-black text-gray-600 uppercase tracking-widest mb-1">Last Scan</span>
                <span className="text-xs font-black text-white uppercase">2.4s Ago</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[8px] font-black text-gray-600 uppercase tracking-widest mb-1">Engine</span>
                <span className="text-xs font-black text-primary uppercase">BlueshotX-v4.2</span>
              </div>
            </div>
            <button
              className="btn-geometric btn-geometric-outline px-8 py-3"
            >
              Full Diagnostic
            </button>
          </div>
        </div>

        {/* System Health & Music */}
        <div className="space-y-6">
          {/* Music Mini Player */}
          <div className="glass-card p-10 space-y-6 relative overflow-hidden group">
            <div className="flex items-center justify-between">
              <h3 className="text-xl font-black uppercase tracking-widest flex items-center gap-3">
                <Music size={24} className="text-primary" /> Live Audio
              </h3>
              <span className="text-[10px] font-black text-primary font-['Orbitron'] uppercase tracking-widest">{stats.activePlayers} Players Active</span>
            </div>

            <div
              className="p-6 bg-white/5 border border-white/5 relative group/player overflow-hidden"
              style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
            >
              <div className="flex items-center gap-6">
                <div className="w-20 h-20 bg-black flex-shrink-0 relative overflow-hidden">
                  {botUser?.avatar ? (
                    <img src={`https://cdn.discordapp.com/avatars/${botUser.id}/${botUser.avatar}.png`} className="w-full h-full object-cover opacity-60 group-hover/player:scale-110 group-hover/player:opacity-100 transition-all duration-700" />
                  ) : (
                    <>
                      <div className="absolute inset-0 bg-primary/20 animate-pulse"></div>
                      <Music className="absolute inset-0 m-auto text-primary opacity-40" size={32} />
                    </>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-black text-gray-500 uppercase tracking-widest mb-1">Global Streaming</p>
                  <p className="text-sm font-black text-white uppercase tracking-wider truncate font-['Orbitron']">Audio Processing Online</p>
                  <div className="flex items-center gap-4 mt-3">
                    <button className="text-gray-500 hover:text-primary transition-colors"><Pause size={16} fill="currentColor" /></button>
                    <button className="text-gray-500 hover:text-primary transition-colors"><SkipForward size={16} fill="currentColor" /></button>
                    <div className="flex-1 h-1 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-primary w-1/3 shadow-neon-sm"></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button 
              onClick={() => window.location.href = '/servers?redirect=music'}
              className="btn-geometric btn-geometric-outline w-full py-3 text-[10px] font-black uppercase tracking-[0.3em] hover:bg-primary/5 hover:border-primary/20 transition-all"
            >
              Open Full Music Control
            </button>
          </div>

          <div className="glass-card p-10 space-y-10">
            <h3 className="text-xl font-black uppercase tracking-widest flex items-center gap-3">
              <Activity size={24} className="text-primary" /> System Health
            </h3>

            <div className="space-y-8">
              <HealthBar label="CPU Load" value={stats.cpu} color="primary" icon={Cpu} />
              <HealthBar label="Database Latency" value={Math.min(100, stats.latency)} color="blue" icon={Network} />
              <HealthBar label="Memory Usage" value={42} color="amber" icon={HardDrive} />
            </div>

            <div className="pt-6 border-t border-white/5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Node Status</span>
                <span className="px-3 py-1 bg-emerald-500/10 text-emerald-500 text-[8px] font-black uppercase border border-emerald-500/20 font-['Orbitron']">Operational</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-widest text-gray-500">Global Region</span>
                <span className="text-[10px] font-black text-white">US-EAST (Primary)</span>
              </div>
            </div>
          </div>

          <div className="glass-card p-8 bg-primary/5 border-primary/10">
            <div className="flex items-center gap-4 mb-4">
              <Globe className="text-primary" size={20} />
              <h4 className="text-sm font-black uppercase tracking-widest">Network News</h4>
            </div>
            <p className="text-[10px] text-gray-500 font-bold uppercase tracking-wider leading-relaxed">
              All systems are running at peak efficiency. No maintenance windows scheduled for the next 48 hours.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
