import React from 'react';
import { Shield, FileText, ArrowLeft, Cpu, Terminal } from 'lucide-react';

const Docs = ({ botUser }) => {
  return (
    <div className="min-h-screen bg-[#000000] text-white flex flex-col items-center justify-center px-6 relative overflow-hidden">

      {/* Background grid */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#0c0c0c_1px,transparent_1px),linear-gradient(to_bottom,#0c0c0c_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] -z-20 pointer-events-none opacity-40" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[150px] -z-10" />

      {/* Nav back */}
      <div className="absolute top-6 left-6">
        <a
          href="/"
          className="flex items-center gap-2 text-[9px] font-black uppercase tracking-[0.2em] font-['Orbitron'] text-gray-500 hover:text-primary transition-colors"
        >
          <ArrowLeft size={14} />
          Back to Home
        </a>
      </div>

      {/* Main Card */}
      <div
        className="w-full max-w-2xl p-[1px] bg-gradient-to-b from-primary/30 to-white/5 shadow-[0_20px_60px_rgba(0,0,0,0.9),0_0_30px_rgba(0,255,255,0.05)]"
        style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
      >
        <div
          className="bg-[#080808]/98 p-12 flex flex-col items-center text-center space-y-8"
          style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
        >
          {/* Icon */}
          <div
            className="w-20 h-20 bg-primary/10 border border-primary/20 flex items-center justify-center shadow-neon"
            style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
          >
            <Terminal size={36} className="text-primary animate-pulse" />
          </div>

          {/* Status badge */}
          <div className="flex items-center gap-2">
            <span
              className="bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-[8px] font-black uppercase tracking-widest px-3 py-1"
              style={{ clipPath: 'polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)' }}
            >
              In Development
            </span>
          </div>

          {/* Title */}
          <div className="space-y-3">
            <h1 className="text-3xl lg:text-4xl font-black font-['Orbitron'] uppercase tracking-wider text-white">
              Docs <span className="text-primary">Coming Soon</span>
            </h1>
            <p className="text-sm text-gray-400 font-semibold leading-relaxed font-['Rajdhani'] uppercase tracking-widest opacity-80 max-w-md mx-auto">
              Our developers are actively writing the documentation. Every command, module, and configuration option will be covered in full detail.
            </p>
          </div>

          {/* Progress terminal block */}
          <div
            className="w-full bg-[#050505] border border-white/5 p-6 text-left space-y-3"
            style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
          >
            <div className="flex items-center gap-2 mb-4 border-b border-white/5 pb-3">
              <div className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse" />
              <span className="text-[9px] font-black font-['Orbitron'] uppercase tracking-widest text-gray-500">docs_build_log.txt</span>
            </div>
            {[
              { status: '✔', label: 'Bot Overview & Setup Guide', done: true },
              { status: '✔', label: 'Anti-Nuke Configuration Reference', done: true },
              { status: '✔', label: 'Auto-Mod Rules & Filters', done: true },
              { status: '…', label: 'Music & Lavalink Integration', done: false },
              { status: '…', label: 'Reaction Roles & Emoji Clones', done: false },
              { status: '…', label: 'Giveaways, Welcomer & Events', done: false },
            ].map((item, i) => (
              <div key={i} className="flex items-center gap-3 text-[10px] font-bold font-['Rajdhani'] uppercase tracking-widest">
                <span className={item.done ? 'text-primary' : 'text-yellow-400'}>{item.status}</span>
                <span className={item.done ? 'text-gray-300' : 'text-gray-600'}>{item.label}</span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="flex flex-col sm:flex-row gap-4 w-full">
            <a
              href="https://discord.gg/3HYkqmuVth"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 py-4 bg-primary text-black hover:scale-[1.02] font-black uppercase tracking-[0.2em] text-[10px] font-['Orbitron'] transition-all shadow-neon flex items-center justify-center gap-2"
              style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
            >
              <Shield size={14} />
              Ask in Support Server
            </a>
            <a
              href="/"
              className="flex-1 py-4 bg-white/5 border border-white/10 hover:bg-white/10 text-white font-black uppercase tracking-[0.2em] text-[10px] font-['Orbitron'] transition-all flex items-center justify-center gap-2"
              style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
            >
              <ArrowLeft size={14} />
              Go Home
            </a>
          </div>
        </div>
      </div>

      <p className="mt-8 text-[9px] font-black uppercase tracking-widest text-gray-600 font-['Orbitron']">
        © {new Date().getFullYear()} Blueshot Core — Documentation In Progress
      </p>
    </div>
  );
};

export default Docs;
