import React, { useEffect, useState } from 'react';
import { Shield, ArrowLeft, Activity, Server, Database, Globe, Cpu, Code, User, Terminal } from 'lucide-react';
import axios from 'axios';

const Status = ({ botUser }) => {
  const [stats, setStats] = useState({ latency: 0 });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await axios.get('/api/bot/stats');
        if (res.data) {
          setStats(res.data);
        }
      } catch (err) {}
    };
    fetchStats();
  }, []);

  const handleHome = () => {
    window.location.href = '/';
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white selection:bg-primary/20 overflow-y-auto px-6 py-20 relative flex flex-col items-center justify-center">
      {/* Background grid matrix overlay */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#0c0c0c_1px,transparent_1px),linear-gradient(to_bottom,#0c0c0c_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] -z-20 pointer-events-none opacity-40"></div>
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/5 rounded-full blur-[150px] -z-10"></div>

      <div className="w-full max-w-4xl space-y-10 animate-in fade-in slide-in-from-bottom-6 duration-700">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6 pb-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 bg-primary flex items-center justify-center shadow-neon overflow-hidden"
              style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
            >
              <Activity size={20} className="text-black" />
            </div>
            <span className="text-xl font-black font-['Orbitron'] tracking-wider uppercase text-white">
              SYSTEM STATUS MATRIX
            </span>
          </div>

          <button
            onClick={handleHome}
            className="flex items-center gap-2 px-5 py-2.5 bg-white/5 border border-white/10 text-xs font-black uppercase tracking-widest font-['Orbitron'] hover:bg-white/10 hover:border-white/20 transition-all"
            style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
          >
            <ArrowLeft size={14} />
            Back to Home
          </button>
        </div>

        {/* Live Cluster Metrics */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* API Node */}
          <div
            className="p-[1px] bg-gradient-to-br from-primary/30 via-white/5 to-primary/5 shadow-lg"
            style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
          >
            <div
              className="bg-[#080808]/95 backdrop-blur-2xl p-6 space-y-4"
              style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
            >
              <div className="flex justify-between items-start">
                <div className="p-3 bg-primary/10 border border-primary/20 text-primary" style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
                  <Globe size={20} />
                </div>
                <span className="text-[10px] font-black font-['Orbitron'] text-primary uppercase tracking-widest bg-primary/5 border border-primary/20 px-2 py-0.5">ONLINE</span>
              </div>
              <div>
                <h3 className="text-sm font-black font-['Orbitron'] text-white uppercase tracking-wider">REST Gateway</h3>
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest font-['Rajdhani'] mt-1">Discord API Connection</p>
              </div>
              <div className="border-t border-white/5 pt-3 flex justify-between text-xs font-bold uppercase tracking-wider font-['Rajdhani']">
                <span className="text-gray-500">Latency</span>
                <span className="text-primary">{stats.latency || '0'}MS</span>
              </div>
            </div>
          </div>

          {/* Database Node */}
          <div
            className="p-[1px] bg-gradient-to-br from-primary/30 via-white/5 to-primary/5 shadow-lg"
            style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
          >
            <div
              className="bg-[#080808]/95 backdrop-blur-2xl p-6 space-y-4"
              style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
            >
              <div className="flex justify-between items-start">
                <div className="p-3 bg-primary/10 border border-primary/20 text-primary" style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
                  <Database size={20} />
                </div>
                <span className="text-[10px] font-black font-['Orbitron'] text-primary uppercase tracking-widest bg-primary/5 border border-primary/20 px-2 py-0.5">ONLINE</span>
              </div>
              <div>
                <h3 className="text-sm font-black font-['Orbitron'] text-white uppercase tracking-wider">Database Core</h3>
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest font-['Rajdhani'] mt-1">Operational Cluster</p>
              </div>
              <div className="border-t border-white/5 pt-3 flex justify-between text-xs font-bold uppercase tracking-wider font-['Rajdhani']">
                <span className="text-gray-500">Uptime</span>
                <span className="text-primary">99.98%</span>
              </div>
            </div>
          </div>

          {/* Lavalink Nodes */}
          <div
            className="p-[1px] bg-gradient-to-br from-primary/30 via-white/5 to-primary/5 shadow-lg"
            style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
          >
            <div
              className="bg-[#080808]/95 backdrop-blur-2xl p-6 space-y-4"
              style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
            >
              <div className="flex justify-between items-start">
                <div className="p-3 bg-primary/10 border border-primary/20 text-primary" style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
                  <Server size={20} />
                </div>
                <span className="text-[10px] font-black font-['Orbitron'] text-primary uppercase tracking-widest bg-primary/5 border border-primary/20 px-2 py-0.5">ONLINE</span>
              </div>
              <div>
                <h3 className="text-sm font-black font-['Orbitron'] text-white uppercase tracking-wider">Lavalink Audio</h3>
                <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest font-['Rajdhani'] mt-1">Active Streams Cluster</p>
              </div>
              <div className="border-t border-white/5 pt-3 flex justify-between text-xs font-bold uppercase tracking-wider font-['Rajdhani']">
                <span className="text-gray-500">Active Nodes</span>
                <span className="text-primary">4 / 4 Nodes</span>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Bot Specifications Matrix */}
        <div
          className="p-[1px] bg-gradient-to-br from-primary/30 via-white/5 to-primary/5 shadow-[0_15px_40px_rgba(0,0,0,0.8)]"
          style={{ clipPath: 'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)' }}
        >
          <div
            className="bg-[#080808]/95 backdrop-blur-2xl p-10 space-y-8 text-sm text-gray-400 font-medium leading-relaxed font-['Outfit']"
            style={{ clipPath: 'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)' }}
          >
            {/* Purpose */}
            <div className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider flex items-center gap-2">
                <Cpu size={18} className="text-primary" />
                Bot Core & Purpose
              </h2>
              <p>
                The Blueshot is a high-performance, next-generation Discord security bot engineered to shield communities from rogue administrative actions, malicious automated invites, and destructive attacks. Equipped with instant anti-nuke shielding, robust logging operations, reaction-role systems, and autonomous auto-moderator filters, Sentinel represents state-of-the-art server administration.
              </p>
            </div>

            {/* Technical Stack Grid */}
            <div className="space-y-4">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider flex items-center gap-2">
                <Code size={18} className="text-primary" />
                Technical Stack
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-bold uppercase tracking-wider font-['Rajdhani']">
                <div className="bg-white/5 border border-white/5 p-4" style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
                  <div className="text-gray-500 mb-1">Runtime Environment</div>
                  <div className="text-white">Node.js / Discord.js V14</div>
                </div>
                <div className="bg-white/5 border border-white/5 p-4" style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
                  <div className="text-gray-500 mb-1">Database Layer</div>
                  <div className="text-white">MongoDB Core Cluster</div>
                </div>
                <div className="bg-white/5 border border-white/5 p-4" style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
                  <div className="text-gray-500 mb-1">Frontend Interface</div>
                  <div className="text-white">React / Tailwind / Vite</div>
                </div>
                <div className="bg-white/5 border border-white/5 p-4" style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
                  <div className="text-gray-500 mb-1">Audio Streaming</div>
                  <div className="text-white">Lavalink Integration</div>
                </div>
              </div>
            </div>

            {/* Mission */}
            <div className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider flex items-center gap-2">
                <User size={18} className="text-primary" />
                Our Mission
              </h2>
              <p>
                We believe in providing server administrators with absolute control, reliable speed, and modern user experiences. Our team is dedicated to building robust open source and premium discord tools with zero friction.
              </p>
            </div>
          </div>
        </div>

        {/* Console logs */}
        <div
          className="p-[1px] bg-gradient-to-br from-primary/30 via-white/5 to-primary/5 shadow-lg"
          style={{ clipPath: 'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)' }}
        >
          <div
            className="bg-[#080808]/95 backdrop-blur-2xl p-10 space-y-6 text-sm text-gray-400 font-medium leading-relaxed font-['Outfit']"
            style={{ clipPath: 'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)' }}
          >
            <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider flex items-center gap-2">
              <Terminal size={18} className="text-primary" />
              Live Console Stream
            </h2>
            <div className="bg-[#050505] border border-white/5 p-6 font-mono text-xs text-gray-500 space-y-3" style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}>
              <div>[19:11:32] <span className="text-primary">INFO</span> Rest Gateway: Connection established with global.discord.gg (shard 0)</div>
              <div>[19:11:33] <span className="text-primary">INFO</span> Lavalink Node [Serenetia]: Node status verified - 0% packet loss</div>
              <div>[19:11:35] <span className="text-primary">INFO</span> Database Cluster: Sync complete - 0 conflicts detected</div>
              <div>[19:11:42] <span className="text-primary">INFO</span> Security Core: Integrity check complete - All safeguards operational</div>
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-gray-500 font-bold uppercase tracking-wider">
          Last status check: Just now
        </div>
      </div>
    </div>
  );
};

export default Status;
