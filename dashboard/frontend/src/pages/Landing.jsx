import React, { useState, useEffect, useRef } from 'react';
import {
  Shield,
  ChevronRight,
  Activity,
  Server,
  Users,
  ShieldAlert,
  Settings,
  ChevronDown,
  Music,
  MessageSquare,
  Eye,
  Sparkles,
  Check,
  HelpCircle,
  Cpu,
  ArrowUpRight,
  Ticket,
  Gift,
  Fingerprint,
  UserPlus,
  Volume2,
  Layout,
  FileText,
  Zap,
  ShieldCheck,
  LayoutDashboard
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';

const StatBox = ({ label, value }) => (
  <div className="flex flex-col items-center justify-center p-8 text-center bg-card/10 border border-white/5 backdrop-blur-md rounded-2xl relative overflow-hidden group hover:border-primary/20 transition-all duration-300">
    <div className="absolute inset-0 bg-gradient-to-br from-primary/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
    <div className="text-3xl lg:text-5xl font-black font-['Orbitron'] text-white mb-2 flex items-center gap-2 relative z-10">
      <span className="text-primary glow-text">{value}</span>
      <span className="text-white/20 font-['Outfit']">+</span>
    </div>
    <p className="text-[10px] lg:text-xs font-bold text-gray-500 uppercase tracking-[0.3em] relative z-10">{label}</p>
  </div>
);

const FeatureCard = ({ icon: Icon, title, description, badge, color = "#00ffff" }) => (
  <div className="relative group w-full transition-all duration-700 hover:-translate-y-2"
       style={{ filter: `drop-shadow(0 0 5px ${color}15)` }}
       onMouseEnter={(e) => { e.currentTarget.style.filter = `drop-shadow(0 0 25px ${color}50)`; }}
       onMouseLeave={(e) => { e.currentTarget.style.filter = `drop-shadow(0 0 5px ${color}15)`; }}>
    
    <div className="absolute top-0 right-0 w-32 h-32 rounded-full blur-[40px] opacity-10 group-hover:opacity-40 transition-all duration-700 pointer-events-none" style={{ backgroundColor: color }}></div>
    
    <div className="relative flex flex-col h-full bg-[#060606]/95 border border-white/5 transition-all duration-500 p-8 min-h-[240px]"
         style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
         onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${color}60`; e.currentTarget.style.boxShadow = `inset 0 0 80px ${color}15`; }}
         onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'; e.currentTarget.style.boxShadow = 'none'; }}>
      
      <div className="flex items-start justify-between mb-8 relative z-10">
        <div className="p-4 bg-white/5 border border-white/10 transition-all duration-500 flex items-center justify-center"
             style={{ color: color, clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
             onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = color; e.currentTarget.style.color = '#000'; e.currentTarget.style.borderColor = color; }}
             onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = color; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)'; }}>
          <Icon size={24} />
        </div>
        
        {badge && (
          <span className="text-[9px] font-black uppercase tracking-[0.2em] px-3 py-1.5 border transition-all duration-500 group-hover:scale-105"
                style={{ backgroundColor: `${color}10`, color: color, borderColor: `${color}30`, clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}>
            {badge}
          </span>
        )}
      </div>

      <div className="relative z-10">
        <h3 className="text-xl font-black font-['Orbitron'] text-white mb-4 uppercase tracking-wider transition-all duration-500 group-hover:tracking-[0.1em]"
            onMouseEnter={(e) => { e.currentTarget.style.color = color; e.currentTarget.style.textShadow = `0 0 15px ${color}60`; }}
            onMouseLeave={(e) => { e.currentTarget.style.color = '#fff'; e.currentTarget.style.textShadow = 'none'; }}>
          {title}
        </h3>
        <p className="text-xs lg:text-sm text-gray-400 leading-relaxed font-medium opacity-85">
          {description}
        </p>
      </div>
    </div>
  </div>
);

const FAQItem = ({ question, answer }) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="border-b border-white/5 py-4">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between text-left py-2 group"
      >
        <span className="text-sm font-bold font-['Orbitron'] text-white uppercase tracking-wider group-hover:text-primary transition-colors">
          {question}
        </span>
        <ChevronDown
          size={16}
          className={`text-gray-500 group-hover:text-primary transition-transform duration-300 ${isOpen ? 'rotate-180 text-primary' : ''}`}
        />
      </button>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <p className="text-xs text-gray-400 leading-relaxed py-3 font-medium opacity-80 uppercase tracking-wide">
              {answer}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const Landing = ({ user, onAuthCheck }) => {
  const [stats, setStats] = useState({ guilds: '0', users: '0', raids: '14,293' });
  const [botUser, setBotUser] = useState(null);
  const [extraOpen, setExtraOpen] = useState(false);
  const [extraPos, setExtraPos] = useState({ top: 0, left: 0 });
  const extraButtonRef = useRef(null);
  const extraPanelRef = useRef(null);

  const handleExtraToggle = () => {
    if (!extraOpen && extraButtonRef.current) {
      const rect = extraButtonRef.current.getBoundingClientRect();
      setExtraPos({ top: rect.bottom + 10, left: rect.left + rect.width / 2 });
    }
    setExtraOpen(prev => !prev);
  };

  // Close on outside click — exclude both the toggle button and the dropdown panel
  useEffect(() => {
    if (!extraOpen) return;
    const close = (e) => {
      const clickedButton = extraButtonRef.current?.contains(e.target);
      const clickedPanel = extraPanelRef.current?.contains(e.target);
      if (!clickedButton && !clickedPanel) {
        setExtraOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [extraOpen]);

  useEffect(() => {
    // Check if we came back from auth
    if (window.location.search.includes('code')) {
      onAuthCheck();
    }

    const fetchStats = async () => {
      try {
        const res = await axios.get('/api/bot/stats');
        setStats({
          guilds: res.data.guilds || '0',
          users: formatNumber(res.data.users || 0),
          raids: '14,293'
        });
      } catch (err) { }
    };

    const fetchBotInfo = async () => {
      try {
        const res = await axios.get('/api/bot/info');
        setBotUser(res.data);
      } catch (err) { }
    };

    fetchStats();
    fetchBotInfo();
  }, []);

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
    return num;
  };

  const handleLogin = () => {
    if (user) {
      window.location.reload(); // App.jsx will pick up user and show dashboard
    } else {
      window.location.href = '/auth/discord';
    }
  };

  const handleInvite = () => {
    if (botUser) {
      window.open(`https://discord.com/api/oauth2/authorize?client_id=${botUser.id}&permissions=8&scope=bot%20applications.commands`, '_blank');
    }
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white selection:bg-primary/20 overflow-x-hidden">

      {/* Extra Dropdown Panel — rendered outside clip-path context via fixed positioning */}
      {extraOpen && (
        <div
          ref={extraPanelRef}
          className="fixed z-[9999] w-48 bg-[#0a0a0a] border border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.95),0_0_20px_rgba(0,255,255,0.06)] py-1"
          style={{
            top: extraPos.top,
            left: extraPos.left,
            transform: 'translateX(-50%)',
            clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)'
          }}
        >
          <div className="px-3 py-1.5 border-b border-white/5 mb-1">
            <span className="text-[8px] font-black font-['Orbitron'] uppercase tracking-[0.2em] text-primary/60">More</span>
          </div>
          <a href="/status" className="flex items-center gap-3 px-4 py-3 text-[9px] font-black uppercase tracking-[0.15em] font-['Orbitron'] text-gray-400 hover:text-primary hover:bg-primary/5 transition-all">
            <Activity size={12} className="text-primary/60 flex-shrink-0" />
            Status
          </a>
          <a href="/about" className="flex items-center gap-3 px-4 py-3 text-[9px] font-black uppercase tracking-[0.15em] font-['Orbitron'] text-gray-400 hover:text-primary hover:bg-primary/5 transition-all">
            <HelpCircle size={12} className="text-primary/60 flex-shrink-0" />
            About
          </a>
          <a href="/docs" className="flex items-center gap-3 px-4 py-3 text-[9px] font-black uppercase tracking-[0.15em] font-['Orbitron'] text-gray-400 hover:text-primary hover:bg-primary/5 transition-all">
            <FileText size={12} className="text-primary/60 flex-shrink-0" />
            Documentation
          </a>
        </div>
      )}
      {/* Background grid matrix overlay */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#0c0c0c_1px,transparent_1px),linear-gradient(to_bottom,#0c0c0c_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] -z-20 pointer-events-none opacity-40"></div>

      {/* Floating Navigation Capsule */}
      <div className="fixed top-6 left-0 right-0 z-50 px-4 md:px-8">
        <div
          className="mx-auto max-w-6xl p-[1px] bg-gradient-to-r from-primary/40 via-white/10 to-primary/40 shadow-[0_10px_35px_rgba(0,0,0,0.9),0_0_20px_rgba(0,255,255,0.06)]"
          style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
        >
          <nav
            className="w-full h-16 bg-[#070707]/95 backdrop-blur-2xl flex items-center justify-between px-6"
            style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 bg-primary flex items-center justify-center shadow-neon overflow-hidden"
                style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
              >
                {botUser?.avatar ? (
                  <img src={`https://cdn.discordapp.com/avatars/${botUser.id}/${botUser.avatar}.png`} className="w-full h-full object-cover" alt="logo" />
                ) : (
                  <Shield size={16} className="text-black" />
                )}
              </div>
              <span className="text-xs lg:text-sm font-black font-['Orbitron'] tracking-wider uppercase text-white hover:text-primary transition-colors cursor-pointer">
                {botUser?.global_name || botUser?.username || 'BLUESHOT'}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-8">
              {/* Home */}
              <a href="#home" className="text-[9px] font-black uppercase tracking-[0.2em] font-['Orbitron'] text-gray-400 hover:text-primary transition-all relative after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-[2px] after:bg-primary hover:after:w-full after:transition-all duration-300">Home</a>

              {/* Features */}
              <a href="#features" className="text-[9px] font-black uppercase tracking-[0.2em] font-['Orbitron'] text-gray-400 hover:text-primary transition-all relative after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-[2px] after:bg-primary hover:after:w-full after:transition-all duration-300">Features</a>

              {/* Extra Dropdown */}
              <div className="relative">
                <button
                  ref={extraButtonRef}
                  onClick={handleExtraToggle}
                  className="flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.2em] font-['Orbitron'] text-gray-400 hover:text-primary transition-all relative after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-[2px] after:bg-primary hover:after:w-full after:transition-all duration-300"
                >
                  Extra
                  <ChevronDown size={10} className={`transition-transform duration-200 ${extraOpen ? 'rotate-180 text-primary' : ''}`} />
                </button>
              </div>


              {/* Premium */}
              <a
                href="#premium"
                className="px-3.5 py-1.5 bg-primary/10 border border-primary/30 text-primary hover:bg-primary hover:text-black transition-all text-[9px] font-black uppercase tracking-[0.2em] font-['Orbitron'] shadow-[0_0_15px_rgba(0,255,255,0.08)] hover:scale-105"
                style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
              >
                Premium
              </a>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={handleLogin}
                className="px-5 py-2 bg-primary/10 text-primary text-[9px] font-black uppercase tracking-[0.15em] hover:bg-primary hover:text-black transition-all font-['Orbitron'] shadow-[0_0_10px_rgba(0,255,255,0.05)] border border-primary/20"
                style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
              >
                Login
              </button>
            </div>
          </nav>
        </div>
      </div>

      {/* Hero Section */}
      <section id="home" className="relative pt-48 lg:pt-56 pb-24 px-6 flex flex-col items-center justify-center text-center">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-primary/10 rounded-full blur-[150px] -z-10"></div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
          className="space-y-8 max-w-7xl"
        >
          <h1 className="text-4xl lg:text-8xl font-black font-['Orbitron'] leading-none text-white uppercase tracking-tight">
            Next-Gen Security For <br />
            <span className="text-primary glow-text tracking-[0.1em]">Discord Servers</span>
          </h1>

          <p className="text-gray-400 text-xs lg:text-sm max-w-xl mx-auto font-medium leading-relaxed opacity-60 uppercase tracking-[0.15em]">
            Protect your community with advanced AI-powered security, raid prevention, and moderation tools in a gamified dashboard experience.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-6">
            <button
              onClick={handleLogin}
              className="group relative px-10 py-4 bg-primary text-black font-black uppercase tracking-[0.2em] text-[10px] transition-all hover:scale-105 active:scale-95 font-['Orbitron']"
              style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
            >
              <div className="flex items-center gap-3 relative z-10">
                <Shield size={16} />
                Dashboard
              </div>
            </button>

            <button
              onClick={handleInvite}
              className="px-10 py-4 bg-white/5 border border-white/10 text-white font-black uppercase tracking-[0.2em] text-[10px] hover:bg-white/10 transition-all flex items-center gap-2 group font-['Orbitron']"
              style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
            >
              <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform" />
              Invite Now!
            </button>
          </div>
        </motion.div>
      </section>

      {/* Stats Grid */}
      <section className="px-6 lg:px-20 pb-36">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
          <StatBox label="Servers Protected" value={stats.guilds} />
          <StatBox label="Raids Prevented" value={stats.raids} />
          <StatBox label="Uptime Percentage" value="99%" />
          <StatBox label="Users Protected" value={stats.users} />
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="px-6 lg:px-20 py-24 border-t border-white/5 bg-card/20 relative">
        <div className="max-w-6xl mx-auto space-y-16">
          <div className="text-center space-y-4">
            <h2 className="text-2xl lg:text-4xl font-black font-['Orbitron'] uppercase tracking-wider text-white">
              Core Security & Utility <span className="text-primary">Modules</span>
            </h2>
            <p className="text-xs text-gray-500 font-bold uppercase tracking-[0.2em] max-w-lg mx-auto">
              Equip your guild with premium enterprise defenses, visual tools, and custom audio layers.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard
              icon={ShieldAlert}
              title="Anti-Nuke Safeguard"
              description="High-speed real-time threat detection to shield roles, channels, webhooks, and integrations from rogue administrators."
              badge="Security Core"
              color="#ef4444" /* Ruby Red */
            />
            <FeatureCard
              icon={FileText}
              title="Autonomous Auto-Mod"
              description="Advanced filter matrices blocking links, spam, mass pings, custom regex patterns, and toxic words instantly, featuring automatic member timeouts."
              badge="Auto-Mod"
              color="#f59e0b" /* Amber Gold */
            />
            <FeatureCard
              icon={Layout}
              title="Embed Architect"
              description="Construct premium Discord embeds and media messages through a responsive editor featuring dynamic real-time previews."
              badge="Utility"
              color="#3b82f6" /* Neon Blue */
            />
            <FeatureCard
              icon={Music}
              title="High-Fidelity Audio"
              description="Lag-free premium voice playback nodes offering queue management, auto-play, and Spotify/YouTube search integration."
              badge="Entertainment"
              color="#a855f7" /* Deep Violet */
            />
            <FeatureCard
              icon={Fingerprint}
              title="Reaction Roles"
              description="Establish reaction role triggers with advanced emoji cloning mechanisms to bypass native Discord reaction limitations."
              badge="Engagement"
              color="#ec4899" /* Cyber Pink */
            />
            <FeatureCard
              icon={Ticket}
              title="Ticketing Systems"
              description="Deploy support channel panels with transcript log generation and queue management tools."
              badge="Support"
              color="#10b981" /* Toxic Green */
            />
            <FeatureCard
              icon={Gift}
              title="Giveaways & Events"
              description="Host server giveaways with automated timer triggers, specific entry conditions, and secure random winner selection."
              badge="Events"
              color="#f43f5e" /* Rose Crimson */
            />
            <FeatureCard
              icon={Activity}
              title="System Logging"
              description="Deploy dynamic channel audit logs, monitoring server configuration updates, moderation actions, and member events."
              badge="Auditing"
              color="#0ea5e9" /* Sky Blue */
            />
            <FeatureCard
              icon={MessageSquare}
              title="Auto Responder"
              description="Program custom text command triggers and automated rules to instantly reply to frequently asked questions in chat."
              badge="Automation"
              color="#84cc16" /* Acid Lime */
            />
          </div>
        </div>
      </section>


      {/* Premium Section */}
      <section id="premium" className="px-6 lg:px-20 py-24 bg-card/10 border-t border-b border-white/5 relative">
        <div className="max-w-6xl mx-auto space-y-16">
          <div className="text-center space-y-4">
            <h2 className="text-2xl lg:text-4xl font-black font-['Orbitron'] uppercase tracking-wider text-white">
              Blueshot <span className="text-primary">Premium</span>
            </h2>
            <p className="text-xs text-gray-500 font-bold uppercase tracking-[0.2em] max-w-lg mx-auto">
              Upgrade your defenses to military-grade protection.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left: Premium Action Card */}
            <div className="lg:col-span-5 flex flex-col justify-between p-[1px] bg-gradient-to-b from-primary/40 to-primary/5 shadow-[0_15px_40px_rgba(0,0,0,0.8),0_0_20px_rgba(0,255,255,0.05)]"
              style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
            >
              <div className="bg-[#080808]/95 p-10 flex flex-col justify-between h-full space-y-8"
                style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
              >
                <div>
                  <div className="flex items-center gap-2 mb-4">
                    <span className="bg-primary/10 border border-primary/30 text-primary text-[8px] font-black uppercase tracking-widest px-2.5 py-1"
                      style={{ clipPath: 'polygon(4px 0, 100% 0, 100% calc(100% - 4px), calc(100% - 4px) 100%, 0 100%, 0 4px)' }}
                    >
                      RECOMMENDED
                    </span>
                  </div>
                  <h3 className="text-2xl font-black font-['Orbitron'] text-white uppercase tracking-wider mb-2">Prime Access</h3>
                  <p className="text-[9px] text-primary font-bold uppercase tracking-widest mb-6">Unrestricted Neural Safeguard</p>
                  
                  <div className="text-5xl font-black font-['Orbitron'] text-white mb-6 flex items-baseline gap-2">
                    <span className="text-primary glow-text">₹249</span>
                    <span className="text-xs text-gray-500 font-bold uppercase tracking-widest">/ month</span>
                  </div>
                  
                  <p className="text-xs text-gray-400 leading-relaxed font-semibold">
                    Unlock infinite scaling limits, high-performance Lavalink audio streams, and complete real-time anti-nuke shielding configuration overrides.
                  </p>
                </div>

                <div className="space-y-4">
                  <a
                    href="https://discord.gg/3HYkqmuVth"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-4 bg-primary text-black hover:bg-primary/95 hover:scale-[1.02] font-black uppercase tracking-[0.2em] text-[10px] font-['Orbitron'] transition-all shadow-neon flex items-center justify-center"
                    style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
                  >
                    Deploy Prime Ultra
                  </a>
                  <p className="text-center text-[9px] text-gray-500 font-bold uppercase tracking-widest">
                    Need standard defenses? Blueshot Basic is $0 forever.
                  </p>
                </div>
              </div>
            </div>

            {/* Right: Modern Matrix HUD Table */}
            <div className="lg:col-span-7 p-[1px] bg-white/10"
              style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
            >
              <div className="bg-[#070707]/95 p-8 h-full flex flex-col justify-between space-y-6"
                style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <span className="text-[10px] font-black font-['Orbitron'] uppercase tracking-widest text-white">System Matrix comparisons</span>
                  <span className="text-[8px] font-black uppercase tracking-widest text-primary glow-text">Online</span>
                </div>

                <div className="flex-1 space-y-4 font-['Rajdhani'] font-bold text-sm">
                  {[
                    { name: 'Anti-Nuke Configurations', basic: '✖ Disabled', prime: '✔ Unlimited' },
                    { name: 'Reaction Roles & Emoji Clones', basic: 'Max 3 Mappings', prime: '✔ Unlimited' },
                    { name: 'Panic Lockdown triggers', basic: '✖ Disabled', prime: '✔ Active' },
                    { name: 'Lavalink Music nodes', basic: 'Standard Quality', prime: '✔ Ultra Streams' },
                    { name: 'Custom Configuration controls', basic: '✖ Disabled', prime: '✔ Active' },
                    { name: 'Dedicated support queues', basic: 'Standard (48h)', prime: '✔ Priority 24/7' }
                  ].map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 py-2.5 border-b border-white/5 items-center hover:bg-white/5 px-2 transition-all">
                      <div className="col-span-6 text-gray-400 uppercase tracking-wider">{row.name}</div>
                      <div className="col-span-3 text-red-500/80 uppercase tracking-widest text-xs">{row.basic}</div>
                      <div className="col-span-3 text-primary uppercase tracking-widest text-xs glow-text">{row.prime}</div>
                    </div>
                  ))}
                </div>

                <div className="text-[9px] text-gray-500 font-bold uppercase tracking-widest border-t border-white/5 pt-4 flex justify-between">
                  <span>SYSTEM: Blueshot Core V2.0</span>
                  <span>ENCRYPTED SECURE LINK</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Uplink */}
      <section className="px-6 py-24 relative overflow-hidden text-center border-t border-white/5">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-primary/5 rounded-full blur-[100px] -z-10"></div>
        <div className="max-w-2xl mx-auto space-y-8">
          <Shield size={48} className="text-primary mx-auto animate-pulse shadow-neon" />
          <h2 className="text-3xl lg:text-5xl font-black font-['Orbitron'] uppercase tracking-wide text-white">
            Secure Your Server Today
          </h2>
          <p className="text-xs text-gray-400 font-bold uppercase tracking-[0.2em] max-w-lg mx-auto opacity-70">
            Establish your neural safeguard in less than 30 seconds. Protect, audit, and play with absolute control.
          </p>
          <div className="pt-4">
            <button
              onClick={handleLogin}
              className="px-10 py-5 bg-primary text-black font-black uppercase tracking-[0.2em] text-[10px] font-['Orbitron'] hover:scale-105 active:scale-95 transition-all shadow-neon"
              style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}
            >
              Initialize Neural Uplink
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-6 lg:px-20 pt-20 pb-10 border-t border-white/5 bg-[#030303] text-gray-500 text-xs">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-16 border-b border-white/5">
          {/* Column 1: Bot details */}
          <div className="lg:col-span-4 space-y-6">
            <div className="flex items-center gap-3">
              <div
                className="w-8 h-8 bg-primary flex items-center justify-center shadow-neon overflow-hidden"
                style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
              >
                {botUser?.avatar ? (
                  <img src={`https://cdn.discordapp.com/avatars/${botUser.id}/${botUser.avatar}.png`} className="w-full h-full object-cover" alt="logo" />
                ) : (
                  <Shield size={16} className="text-black" />
                )}
              </div>
              <span className="font-black font-['Orbitron'] tracking-widest text-white uppercase text-sm">
                {botUser?.global_name || botUser?.username || 'The Blueshot'}
              </span>
            </div>
            <p className="text-xs text-gray-400 font-semibold leading-relaxed font-['Rajdhani'] uppercase tracking-widest opacity-80">
              The ultimate multipurpose Discord bot engineered for modern servers with advanced security, auditing, and performance.
            </p>
          </div>

          {/* Column 2: Quick Links */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="text-xs font-black font-['Orbitron'] tracking-[0.2em] text-white uppercase">Quick Links</h4>
            <ul className="space-y-3 font-bold uppercase tracking-wider text-sm font-['Rajdhani']">
              <li>
                <button onClick={handleLogin} className="flex items-center gap-2 hover:text-primary transition-colors">
                  <Layout size={14} className="text-primary/60" />
                  Dashboard
                </button>
              </li>
              <li>
                <a href="#features" className="flex items-center gap-2 hover:text-primary transition-colors">
                  <Activity size={14} className="text-primary/60" />
                  Features
                </a>
              </li>
              <li>
                <a href="/docs" className="flex items-center gap-2 hover:text-primary transition-colors">
                  <FileText size={14} className="text-primary/60" />
                  Documentation
                </a>
              </li>
              <li>
                <a href="#premium" className="flex items-center gap-2 hover:text-primary transition-colors">
                  <Zap size={14} className="text-primary/60" />
                  Premium
                </a>
              </li>
            </ul>
          </div>

          {/* Column 3: Support */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="text-xs font-black font-['Orbitron'] tracking-[0.2em] text-white uppercase">Support</h4>
            <ul className="space-y-3 font-bold uppercase tracking-wider text-sm font-['Rajdhani']">
              <li>
                <a href="https://discord.gg/3HYkqmuVth" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-primary transition-colors">
                  <Users size={14} className="text-primary/60" />
                  Support Server
                </a>
              </li>
              <li>
                <a href="/terms" className="flex items-center gap-2 hover:text-primary transition-colors">
                  <ShieldCheck size={14} className="text-primary/60" />
                  Terms of Service
                </a>
              </li>
              <li>
                <a href="/privacy" className="flex items-center gap-2 hover:text-primary transition-colors">
                  <Fingerprint size={14} className="text-primary/60" />
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="https://discord.gg/3HYkqmuVth" target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-primary transition-colors">
                  <MessageSquare size={14} className="text-primary/60" />
                  Contact Us
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Statistics */}
          <div className="lg:col-span-2 space-y-4">
            <h4 className="text-xs font-black font-['Orbitron'] tracking-[0.2em] text-white uppercase">Statistics</h4>
            <div className="space-y-3 font-black text-xs font-['Rajdhani'] uppercase tracking-widest">
              <div className="flex items-center justify-between border-b border-white/5 pb-1">
                <span className="flex items-center gap-2 text-gray-500">
                  <Server size={14} className="text-primary/60" />
                  SERVERS:
                </span>
                <span className="text-white">{stats.guilds}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-1">
                <span className="flex items-center gap-2 text-gray-500">
                  <Users size={14} className="text-primary/60" />
                  USERS:
                </span>
                <span className="text-white">{stats.users}</span>
              </div>
              <div className="flex items-center justify-between border-b border-white/5 pb-1">
                <span className="flex items-center gap-2 text-gray-500">
                  <Activity size={14} className="text-primary/60" />
                  UPTIME:
                </span>
                <span className="text-primary glow-text">99.9%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="max-w-6xl mx-auto pt-10 flex flex-col md:flex-row items-center justify-between gap-6">
          <button
            onClick={handleInvite}
            className="flex items-center gap-2 px-6 py-3 border border-white/10 hover:border-primary/40 hover:bg-primary/5 hover:text-white transition-all text-xs font-black uppercase tracking-widest font-['Orbitron']"
            style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
          >
            <Shield size={12} className="text-primary animate-pulse" />
            Join Us
          </button>

          <div className="flex flex-col md:flex-row items-center gap-4 text-xs font-bold uppercase tracking-widest font-['Rajdhani']">
            <span>© {new Date().getFullYear()} Blueshot Core. All rights reserved.</span>
            <span className="hidden md:inline text-white/10">|</span>
            <div className="flex items-center gap-3">
              <a href="/terms" className="hover:text-primary transition-colors">Terms</a>
              <span className="text-white/10">•</span>
              <a href="/privacy" className="hover:text-primary transition-colors">Privacy</a>
              <span className="text-white/10">•</span>
              <a href="https://discord.gg/3HYkqmuVth" className="hover:text-primary transition-colors">Support</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Landing;
