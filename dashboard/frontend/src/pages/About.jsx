import React, { useEffect, useState, useRef } from 'react';
import {
  MessageSquare, Instagram, Github, Mail, Youtube, Monitor, ShieldAlert,
  Shield, ChevronDown, Activity, FileText, HelpCircle, Layout, Zap, Users, ShieldCheck, Fingerprint, Server
} from 'lucide-react';
import axios from 'axios';

// ==========================================
// ADD YOUR DISCORD IDs & SOCIAL LINKS HERE!
// ==========================================
const TEAM_MEMBERS = [
  {
    id: "1437049201476243506", // Owner ID
    fallbackName: "Deadlykrz.",
    role: "OWNER & LEAD DEV",
    description: "The visionary behind The Blueshot. Orchestrates all operations, drives the core development, and makes the critical decisions that shape the bot's future.",
    color: "#fa0f0fff", // Red Theme
    socials: {
      discord: "https://discord.com/users/1437049201476243506"
    }
  },
  {
    id: "1383706658315960330", // Sponsor ID
    fallbackName: "Sponsor",
    role: "SPONSOR",
    description: "The backbone of our infrastructure. Generously funds and manages the high-performance hosting servers to ensure The Blueshot runs 24/7 with zero latency.",
    color: "#1a0bf0ff", // Blue Theme
    socials: {
      discord: "https://discord.com/users/1383706658315960330",
      github: "https://github.com/titanxdevz",
      youtube: "https://www.youtube.com/channel/UC2SSQn5rpPAd5DY-gwG2OpA",
      instagram: "https://instagram.com/iam92lr",
      mail: "anshthedev59@gmail.com"
    }
  },
  {
    id: "685040156134342672", // Lead Engineer ID
    fallbackName: "Bug Hunter",
    role: "BUG HUNTER",
    description: "The relentless investigator of The Blueshot. Tracks down system vulnerabilities, isolates critical bugs, and ensures absolute stability across all features.",
    color: "#9109ecff", // Purple Theme
    socials: {
      discord: "https://discord.com/users/685040156134342672",
      github: "https://github.com/developer",
      youtube: "https://youtube.com/",
      instagram: "https://instagram.com/",
      mail: "mailto:dev@example.com"
    }
  }
];

const SocialButton = ({ icon: Icon, href, color }) => (
  <a href={href} target="_blank" rel="noopener noreferrer"
    className="w-10 h-10 flex items-center justify-center border border-white/10 transition-all hover:scale-110 hover:border-transparent"
    style={{ color: color }}
    onMouseEnter={(e) => {
      e.currentTarget.style.backgroundColor = color;
      e.currentTarget.style.color = '#080808';
      e.currentTarget.style.boxShadow = `0 0 15px ${color}`;
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.backgroundColor = 'transparent';
      e.currentTarget.style.color = color;
      e.currentTarget.style.boxShadow = 'none';
    }}>
    <Icon size={16} />
  </a>
);

const About = ({ user }) => {
  const [profiles, setProfiles] = useState({});
  const [stats, setStats] = useState({ guilds: '0', users: '0', raids: '14,293' });
  const [botUser, setBotUser] = useState(null);
  const [extraOpen, setExtraOpen] = useState(false);
  const [extraPos, setExtraPos] = useState({ top: 0, left: 0 });
  const extraButtonRef = useRef(null);
  const extraPanelRef = useRef(null);

  // Close dropdown on outside click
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
    // Fetch Discord Profiles
    const fetchProfiles = async () => {
      const fetched = {};
      for (const member of TEAM_MEMBERS) {
        if (!member.id || member.id.includes("HERE")) continue;
        try {
          const res = await fetch(`/api/user/resolve/${member.id}`);
          if (res.ok) {
            fetched[member.id] = await res.json();
          }
          
          // Fetch Real-Time Presence via Lanyard
          try {
            const lanyardRes = await fetch(`https://api.lanyard.rest/v1/users/${member.id}`);
            if (lanyardRes.ok) {
              const lanyardData = await lanyardRes.json();
              if (lanyardData.success && fetched[member.id]) {
                fetched[member.id].presence = lanyardData.data;
              }
            }
          } catch (e) {
            console.warn("Lanyard fetch failed", e);
          }
          
        } catch (err) {
          console.warn(`Failed to fetch profile for ${member.id}`, err);
        }
      }
      setProfiles(fetched);
    };

    // Fetch Global Stats for Footer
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

    // Fetch Bot Info for Header
    const fetchBotInfo = async () => {
      try {
        const res = await axios.get('/api/bot/info');
        setBotUser(res.data);
      } catch (err) { }
    };

    fetchProfiles();
    fetchStats();
    fetchBotInfo();
  }, []);

  const formatNumber = (num) => {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'k';
    return num;
  };

  const handleExtraToggle = () => {
    if (!extraOpen && extraButtonRef.current) {
      const rect = extraButtonRef.current.getBoundingClientRect();
      setExtraPos({ top: rect.bottom + 10, left: rect.left + rect.width / 2 });
    }
    setExtraOpen(prev => !prev);
  };

  const handleLogin = () => {
    if (user) {
      window.location.href = '/dashboard';
    } else {
      window.location.href = '/auth/discord';
    }
  };

  const handleInvite = () => {
    if (botUser) {
      window.open(`https://discord.com/api/oauth2/authorize?client_id=${botUser.id}&permissions=8&scope=bot%20applications.commands`, '_blank');
    }
  };

  const renderCard = (rawMember) => {
    // Fix: Strip alpha channel (e.g., #f51515ff -> #f51515) so CSS appending doesn't generate invalid 10-char hexes
    const member = {
      ...rawMember,
      color: rawMember.color?.length > 7 ? rawMember.color.substring(0, 7) : rawMember.color
    };

    const profile = profiles[member.id];
    // Prioritize Discord's Global Display Name (nickname), fallback to raw username
    const username = profile ? (profile.global_name || profile.username) : member.fallbackName;

    let avatarUrl = `https://cdn.discordapp.com/embed/avatars/0.png`;
    if (profile && profile.avatar) {
      avatarUrl = `https://cdn.discordapp.com/avatars/${profile.id}/${profile.avatar}${profile.avatar.startsWith('a_') ? '.gif' : '.png'}?size=256`;
    }

    let bannerUrl = null;
    if (profile && profile.banner) {
      bannerUrl = `https://cdn.discordapp.com/banners/${profile.id}/${profile.banner}${profile.banner.startsWith('a_') ? '.gif' : '.png'}?size=1024`;
    }

    let decorationUrl = null;
    if (profile && profile.avatar_decoration_data) {
      decorationUrl = `https://cdn.discordapp.com/avatar-decoration-presets/${profile.avatar_decoration_data.asset}.png?size=256`;
    }

    const bannerStyle = bannerUrl
      ? { backgroundImage: `url(${bannerUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' }
      : { background: `linear-gradient(180deg, ${member.color}88, transparent)` };

    // Real-Time Status Mapping
    const presence = profile?.presence;
    let statusColor = '#80848e'; // Offline (Default)
    if (presence) {
      switch (presence.discord_status) {
        case 'online': statusColor = '#23a559'; break; // Green
        case 'dnd': statusColor = '#f23f43'; break;    // Red
        case 'idle': statusColor = '#f0b232'; break;   // Yellow
      }
    }

    return (
      <div key={member.id} className="relative group w-full max-w-[360px] mx-auto transition-all duration-700 hover:-translate-y-3"
        style={{ filter: `drop-shadow(0 0 5px ${member.color}15)` }}
        onMouseEnter={(e) => e.currentTarget.style.filter = `drop-shadow(0 0 25px ${member.color}50)`}
        onMouseLeave={(e) => e.currentTarget.style.filter = `drop-shadow(0 0 5px ${member.color}15)`}>

        <div className="relative flex flex-col h-full bg-[#060606]/95 border border-white/5 transition-all duration-700"
          style={{ clipPath: 'polygon(20px 0, 100% 0, 100% calc(100% - 20px), calc(100% - 20px) 100%, 0 100%, 0 20px)' }}
          onMouseEnter={(e) => { e.currentTarget.style.borderColor = `${member.color}60`; e.currentTarget.style.boxShadow = `inset 0 0 80px ${member.color}15`; }}
          onMouseLeave={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)'; e.currentTarget.style.boxShadow = 'none'; }}>

          <div className="relative h-[140px] overflow-hidden" style={bannerStyle}>
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/40 to-[#060606]/95"></div>
          </div>

          <div className="absolute top-[80px] left-1/2 -translate-x-1/2 z-10 transition-all duration-700 group-hover:scale-[1.15]">
            <div className="relative bg-[#080808] p-[4px] rounded-full transition-all duration-700" 
                 style={{ boxShadow: `0 0 20px ${member.color}80, 0 0 60px ${member.color}40, 0 0 100px ${member.color}20` }}>
              <img src={avatarUrl} alt={username} className="w-[100px] h-[100px] object-cover rounded-full border-[2px] transition-all duration-700 opacity-90 group-hover:opacity-100" 
                   style={{ borderColor: member.color, filter: `drop-shadow(0 0 10px ${member.color}60)` }} />
              
              {/* Avatar Decoration Overlay */}
              {decorationUrl && (
                <img src={decorationUrl} alt="Decoration" className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[120px] h-[120px] object-cover pointer-events-none z-20" />
              )}

              {/* Real-Time Status Dot */}
              <div className="absolute bottom-1 right-1 w-5 h-5 border-[3px] border-[#080808] rounded-full z-30 transition-colors duration-500" 
                   style={{ backgroundColor: statusColor, boxShadow: `0 0 10px ${statusColor}` }}></div>
            </div>
          </div>

          <div className="flex flex-col flex-1 px-8 pt-[60px] pb-8 text-center items-center z-10">
            <h2 className="text-2xl font-black font-['Orbitron'] text-white tracking-wider">
              {username}
            </h2>

            <div className="mt-3 px-4 py-1 rounded-full border text-[10px] font-bold tracking-[0.15em] uppercase transition-all duration-500 group-hover:shadow-[0_0_15px_currentColor]"
              style={{ borderColor: `${member.color}55`, color: member.color, backgroundColor: `${member.color}15` }}>
              {member.role}
            </div>

            <p className="mt-5 text-[13px] text-gray-300 font-medium leading-relaxed max-w-[280px]">
              {member.description}
            </p>

            <div className="flex-1 min-h-[40px]"></div>

            <div className="mt-6 flex items-center justify-center gap-3 w-full border-t border-white/10 pt-6 relative z-20">
              {member.socials.discord && <SocialButton icon={MessageSquare} href={member.socials.discord} color={member.color} />}
              {member.socials.github && <SocialButton icon={Github} href={member.socials.github} color={member.color} />}
              {member.socials.youtube && <SocialButton icon={Youtube} href={member.socials.youtube} color={member.color} />}
              {member.socials.instagram && <SocialButton icon={Instagram} href={member.socials.instagram} color={member.color} />}
              {member.socials.mail && <SocialButton icon={Mail} href={member.socials.mail} color={member.color} />}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#000000] text-white selection:bg-primary/20 overflow-x-hidden relative flex flex-col">
      {/* Extra Dropdown Panel */}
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

      {/* Background Grid Overlay */}
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#0c0c0c_1px,transparent_1px),linear-gradient(to_bottom,#0c0c0c_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] -z-20 pointer-events-none opacity-40" />

      {/* -----------------------------
          HEADER FROM LANDING PAGE 
          ----------------------------- */}
      <div className="absolute top-6 left-0 right-0 z-50 px-4 md:px-8">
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
                {botUser?.global_name || botUser?.username || 'The Blueshot'}
              </span>
            </div>

            <div className="hidden md:flex items-center gap-8">
              <a href="/" className="text-[9px] font-black uppercase tracking-[0.2em] font-['Orbitron'] text-gray-400 hover:text-primary transition-all relative after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-[2px] after:bg-primary hover:after:w-full after:transition-all duration-300">Home</a>
              <a href="/#features" className="text-[9px] font-black uppercase tracking-[0.2em] font-['Orbitron'] text-gray-400 hover:text-primary transition-all relative after:absolute after:bottom-[-4px] after:left-0 after:w-0 after:h-[2px] after:bg-primary hover:after:w-full after:transition-all duration-300">Features</a>

              <div className="relative">
                <button
                  ref={extraButtonRef}
                  onClick={handleExtraToggle}
                  className="flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.2em] font-['Orbitron'] text-primary transition-all relative after:absolute after:bottom-[-4px] after:left-0 after:w-full after:h-[2px] after:bg-primary"
                >
                  Extra
                  <ChevronDown size={10} className={`transition-transform duration-200 ${extraOpen ? 'rotate-180 text-primary' : ''}`} />
                </button>
              </div>

              <a
                href="/#premium"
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
                {user ? 'Dashboard' : 'Login'}
              </button>
            </div>
          </nav>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-grow pt-40 pb-20 flex flex-col items-center">
        {/* Header text */}
        <div className="w-full max-w-[1200px] mx-auto flex flex-col items-center z-10 text-center mb-16 px-6">
          <h1 className="text-4xl font-black font-['Orbitron'] tracking-wider uppercase text-white glow-text mb-4">THE CORE TEAM</h1>
          <p className="text-gray-400 font-medium text-sm tracking-wide max-w-2xl leading-relaxed">
            World-class developers, designers, and security experts committed to building<br />the next generation of Discord bot technology.
          </p>
        </div>

        {/* Cards Grid */}
        <div className="w-full max-w-[1200px] mx-auto z-10 relative px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {TEAM_MEMBERS.map(member => renderCard(member))}
          </div>
        </div>
      </div>

      {/* -----------------------------
          FOOTER FROM LANDING PAGE 
          ----------------------------- */}
      <footer className="px-6 lg:px-20 pt-20 pb-10 border-t border-white/5 bg-[#030303] text-gray-500 text-xs w-full z-10">
        <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-16 border-b border-white/5">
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
                <a href="/#features" className="flex items-center gap-2 hover:text-primary transition-colors">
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
                <a href="/#premium" className="flex items-center gap-2 hover:text-primary transition-colors">
                  <Zap size={14} className="text-primary/60" />
                  Premium
                </a>
              </li>
            </ul>
          </div>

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

export default About;
