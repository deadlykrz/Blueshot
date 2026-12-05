import React, { useState, useEffect } from 'react';
import { Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Settings as SettingsIcon,
  ShieldAlert,
  Music,
  MessageSquare,
  Users,
  Activity,
  LogOut,
  Bell,
  Menu,
  X,
  ChevronRight,
  Zap,
  Fingerprint,
  Repeat as RepeatIcon,
  FileText,
  Heart,
  ShieldCheck,
  Layout
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import Dashboard from './pages/Dashboard';
import Landing from './pages/Landing';
import Servers from './pages/Servers';
import AntiNuke from './pages/AntiNuke';
import MusicPage from './pages/Music';
import SettingsPage from './pages/Settings';
import AutoMod from './pages/AutoMod';
import ReactionRoles from './pages/ReactionRoles';
import Logs from './pages/Logs';
import EmbedPage from './pages/Embed';
import PrivacyPolicy from './pages/Privacy';
import TermsOfService from './pages/Terms';
import Docs from './pages/Docs';
import Status from './pages/Status';
import About from './pages/About';

// Configure Axios - Use relative path in production
axios.defaults.baseURL = window.location.origin;
axios.defaults.withCredentials = true;

const SidebarLink = ({ to, icon: Icon, label, active }) => (
  <Link
    to={to}
    className={`flex items-center gap-4 px-5 py-4 transition-all duration-300 group ${active ? 'bg-primary/5 border border-primary/20 text-primary shadow-neon-sm' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5 border border-transparent'}`}
    style={active ? { clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' } : {}}
  >
    <Icon size={20} className={`${active ? 'text-primary' : 'text-gray-600 group-hover:text-primary'} transition-colors`} />
    <span className={`font-black uppercase tracking-[0.2em] text-[10px] font-['Orbitron'] ${active ? 'text-primary' : 'text-gray-500 group-hover:text-white'}`}>{label}</span>
  </Link>
);

const Placeholder = ({ title, description }) => (
  <div className="h-[60vh] flex flex-col items-center justify-center text-center p-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
    <div className="w-24 h-24 bg-primary/10 flex items-center justify-center mb-8 shadow-neon border border-primary/20" style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}>
      <Activity className="text-primary animate-pulse" size={40} />
    </div>
    <h1 className="text-3xl font-black font-['Orbitron'] tracking-[0.2em] mb-4 uppercase text-white">{title}</h1>
    <p className="text-gray-500 font-bold uppercase tracking-[0.3em] font-['Rajdhani'] max-w-md mx-auto leading-relaxed">{description}</p>
    <div className="mt-10 p-4 bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-[0.2em] text-primary/60 font-['Orbitron']">
      Sector Currently Under Development
    </div>
  </div>
);

const PremiumShield = ({ children, guildId }) => {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ isPremium: false });

  useEffect(() => {
    const checkPremium = async () => {
      try {
        const res = await axios.get(`/api/premium/status/${guildId}`);
        setStatus(res.data);
      } catch (err) {
        setStatus({ isPremium: false });
      } finally {
        setLoading(false);
      }
    };
    if (guildId) checkPremium();
    else setLoading(false);
  }, [guildId]);

  if (loading) return (
    <div className="py-40 flex flex-col items-center justify-center space-y-4">
      <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin shadow-neon"></div>
    </div>
  );

  if (!status.isPremium) {
    return (
      <div className="h-[70vh] flex flex-col items-center justify-center text-center p-10 animate-in fade-in zoom-in-95 duration-700">
        <div className="w-24 h-24 bg-primary/10 flex items-center justify-center mb-8 shadow-neon border border-primary/20 relative" style={{ clipPath: 'polygon(15px 0, 100% 0, 100% calc(100% - 15px), calc(100% - 15px) 100%, 0 100%, 0 15px)' }}>
          <Zap className="text-primary fill-primary/20" size={40} />
          <div className="absolute -top-2 -right-2 bg-primary text-black text-[8px] font-black px-2 py-1 uppercase font-['Orbitron'] shadow-neon">Premium</div>
        </div>
        <h1 className="text-3xl font-black font-['Orbitron'] tracking-[0.2em] mb-4 uppercase text-white">Access Restricted</h1>
        <p className="text-gray-500 font-bold uppercase tracking-[0.2em] font-['Rajdhani'] max-w-md mx-auto leading-relaxed mb-10">
          This sector requires <span className="text-primary">The Blueshot Premium</span>. You or this server do not have an active subscription.
        </p>

        <div className="flex flex-col sm:flex-row gap-4">
          <a
            href="https://discord.gg/3HYkqmuVth"
            target="_blank"
            rel="noopener noreferrer"
            className="px-10 py-4 bg-primary text-black font-black uppercase tracking-widest text-xs font-['Orbitron'] shadow-neon hover:scale-105 transition-all"
            style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
          >
            Upgrade Now
          </a>
          <button
            onClick={() => window.history.back()}
            className="px-10 py-4 bg-white/5 border border-white/10 text-white font-black uppercase tracking-widest text-xs font-['Orbitron'] hover:bg-white/10 transition-all"
            style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  return children;
};

const App = () => {
  const [botUser, setBotUser] = useState(null);
  const [user, setUser] = useState(null);
  const [guilds, setGuilds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    checkAuth();
    fetchBotInfo();
  }, []);

  const fetchBotInfo = async () => {
    try {
      const res = await axios.get('/api/bot/info');
      setBotUser(res.data);
    } catch (err) { }
  };

  const checkAuth = async () => {
    try {
      const res = await axios.get('/api/user/info');
      setUser(res.data);
      // Also fetch guilds for the switcher
      const gRes = await axios.get('/api/user/guilds');
      setGuilds(gRes.data);
    } catch (err) {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const currentGuildId = location.pathname.match(/\d{17,20}/)?.[0];
  const currentGuild = guilds.find(g => g.id === currentGuildId);

  const handleLogout = async () => {
    window.location.href = '/auth/logout';
  };

  if (loading) return (
    <div className="h-screen bg-[#050505] flex items-center justify-center flex-col gap-6">
      <div className="w-16 h-16 border-4 border-primary border-t-transparent rounded-full animate-spin shadow-neon"></div>
      <div className="text-[10px] font-black text-primary uppercase tracking-[0.5em] animate-pulse font-['Orbitron']">Uplink in Progress</div>
    </div>
  );

  if (location.pathname === '/privacy') {
    return <PrivacyPolicy botUser={botUser} />;
  }
  if (location.pathname === '/terms') {
    return <TermsOfService botUser={botUser} />;
  }
  if (location.pathname === '/docs') {
    return <Docs botUser={botUser} />;
  }
  if (location.pathname === '/status') {
    return <Status botUser={botUser} />;
  }
  if (location.pathname === '/about') {
    return <About botUser={botUser} />;
  }

  if (!user) return <Landing user={user} onAuthCheck={checkAuth} />;

  return (
    <div className="flex h-screen overflow-hidden bg-[#050505]">
      {/* Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: sidebarOpen ? 300 : 0, opacity: sidebarOpen ? 1 : 0 }}
        className="h-full flex flex-col z-50 overflow-hidden relative border-r border-white/5 bg-[#080808]"
      >
        <div className="p-8 mb-4">
          <div className="flex items-center gap-4">
            <div
              className="w-12 h-12 bg-primary flex items-center justify-center shadow-neon overflow-hidden"
              style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
            >
              {botUser?.avatar ? (
                <img src={`https://cdn.discordapp.com/avatars/${botUser.id}/${botUser.avatar}.png`} className="w-full h-full object-cover" />
              ) : (
                <ShieldAlert className="text-black" size={28} />
              )}
            </div>
            <div>
              <h1 className="text-xl font-black font-['Orbitron'] tracking-tighter leading-none text-white uppercase">
                {botUser?.global_name || botUser?.username || 'BLUESHOT'}
              </h1>
              <span className="text-[10px] font-bold text-primary tracking-[0.3em] uppercase opacity-80">
                PRIME CORE
              </span>
            </div>
          </div>
        </div>

        {/* Server Switcher */}
        <div className="px-6 mb-8">
          <div
            className="p-4 bg-white/5 border border-white/5 flex items-center justify-between group hover:bg-white/10 transition-all cursor-pointer relative"
            style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
          >
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 bg-black border border-white/5 overflow-hidden flex-shrink-0"
                style={{ clipPath: 'polygon(6px 0, 100% 0, 100% calc(100% - 6px), calc(100% - 6px) 100%, 0 100%, 0 6px)' }}
              >
                {currentGuild?.icon ? (
                  <img src={`https://cdn.discordapp.com/icons/${currentGuild.id}/${currentGuild.icon}.png`} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-primary font-black uppercase text-xs">
                    {currentGuild?.name ? currentGuild.name.charAt(0) : '✗'}
                  </div>
                )}
              </div>
              <div className="max-w-[120px]">
                <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-0.5">Active Context</p>
                <p className="text-xs font-bold text-white truncate">{currentGuild?.name || 'Select Server'}</p>
              </div>
            </div>
            <ChevronRight size={14} className="text-gray-600 group-hover:text-primary transition-colors" />

            {/* Dropdown would go here - for now it links to /servers */}
            <Link to="/servers" className="absolute inset-0 z-10 opacity-0"></Link>
          </div>
        </div>

        <nav className="flex-1 px-6 space-y-2 overflow-y-auto custom-scrollbar">
          <SidebarLink to="/dashboard" icon={LayoutDashboard} label="Overview" active={location.pathname === '/dashboard'} />
          <SidebarLink to="/servers" icon={Users} label="My Servers" active={location.pathname === '/servers'} />

          <AnimatePresence mode="wait">
            {!currentGuildId ? (
              <motion.div
                key="server-list" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}
                className="pt-4 space-y-2 border-t border-white/5"
              >
                <p className="px-4 text-[10px] font-black uppercase tracking-[0.2em] text-gray-600 mb-2">Select Server</p>
                {guilds.map(guild => (
                  <Link
                    key={guild.id} to={`/security/${guild.id}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-white/5 transition-all group"
                  >
                    <div className="w-8 h-8 bg-black border border-white/5 overflow-hidden flex-shrink-0">
                      {guild.icon ? (
                        <img src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] font-black text-primary uppercase font-['Orbitron']">{guild.name.charAt(0)}</div>
                      )}
                    </div>
                    <span className="text-xs font-bold text-gray-500 group-hover:text-white truncate transition-colors font-['Orbitron']">{guild.name}</span>
                  </Link>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="management-links" initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}
                className="pt-4 space-y-2 border-t border-white/5"
              >
                <p className="px-4 text-[10px] font-black uppercase tracking-[0.2em] text-primary mb-4 glow-text">Management</p>
                <SidebarLink to={`/security/${currentGuildId}`} icon={ShieldAlert} label="Anti-Nuke" active={location.pathname.startsWith('/security')} />
                <SidebarLink to={`/automod/${currentGuildId}`} icon={Zap} label="Auto-Mod" active={location.pathname.startsWith('/automod')} />
                <SidebarLink to={`/settings/${currentGuildId}`} icon={SettingsIcon} label="Bot Settings" active={location.pathname.startsWith('/settings')} />
                <SidebarLink to={`/embed/${currentGuildId}`} icon={LayoutDashboard} label="Embed" active={location.pathname.startsWith('/embed')} />
                <SidebarLink to={`/music/${currentGuildId}`} icon={Music} label="Music Control" active={location.pathname.startsWith('/music')} />
                <SidebarLink to={`/rr/${currentGuildId}`} icon={Fingerprint} label="Reaction Roles" active={location.pathname.startsWith('/rr')} />
                <SidebarLink to={`/logs/${currentGuildId}`} icon={FileText} label="System Logs" active={location.pathname.startsWith('/logs')} />
              </motion.div>
            )}
          </AnimatePresence>
        </nav>

        <div className="p-6 border-t border-white/5 bg-black/20">
          <button
            onClick={handleLogout}
            className="btn-geometric btn-geometric-outline w-full py-4 flex items-center justify-center gap-4 group border-red-500/10 hover:border-red-500/30 hover:bg-red-500/10"
          >
            <LogOut size={16} className="text-red-500/60 group-hover:text-red-500 transition-colors" />
            <span className="text-red-500/60 group-hover:text-red-500">Logout</span>
          </button>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 relative">
        {/* Header */}
        <header className="h-24 flex items-center justify-between px-10 border-b border-white/5 bg-[#050505]/80 backdrop-blur-xl sticky top-0 z-40">
          <div className="flex items-center gap-6">
            <button
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="w-10 h-10 flex items-center justify-center hover:bg-white/5 transition-colors border border-white/5"
            >
              <Menu size={20} className="text-gray-400" />
            </button>
            <h2 className="text-lg font-black font-['Orbitron'] text-white tracking-tight uppercase">
              {location.pathname.split('/')[1] || 'Overview'}
            </h2>
          </div>

          <div className="flex items-center gap-8">
            <button className="relative w-10 h-10 flex items-center justify-center text-gray-500 hover:text-primary transition-colors hover:bg-primary/5 border border-white/5">
              <Bell size={20} />
              <span className="absolute top-2 right-2 w-2 h-2 bg-primary shadow-neon animate-pulse"></span>
            </button>

            <div className="flex items-center gap-4 pl-8 border-l border-white/10">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-black text-white font-['Orbitron']">{user.global_name || user.username}</p>
                <p className="text-[10px] font-bold text-primary uppercase tracking-widest opacity-60">Administrator</p>
              </div>
              <div
                className="w-12 h-12 bg-gradient-to-br from-primary to-[#0088ff] p-[2px] shadow-neon-sm"
                style={{ clipPath: 'polygon(8px 0, 100% 0, 100% calc(100% - 8px), calc(100% - 8px) 100%, 0 100%, 0 8px)' }}
              >
                <div
                  className="w-full h-full bg-black flex items-center justify-center overflow-hidden"
                  style={{ clipPath: 'polygon(7px 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%, 0 7px)' }}
                >
                  <img
                    src={user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png` : `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.username}`}
                    alt="avatar"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto p-10 bg-[#050505] selection:bg-primary/20">
          <div className="max-w-[1600px] mx-auto">
            <Routes>
              <Route path="/dashboard" element={<Dashboard user={user} botUser={botUser} />} />
              <Route path="/servers" element={<Servers />} />
              <Route path="/security/:guildId" element={<AntiNuke />} />
              <Route path="/automod/:guildId" element={<AutoMod />} />
              <Route path="/music/:guildId" element={<MusicPage />} />
              <Route path="/rr/:guildId" element={<ReactionRoles />} />
              <Route path="/logs/:guildId" element={<Logs />} />
              <Route path="/embed/:guildId" element={<PremiumShield guildId={currentGuildId}><EmbedPage /></PremiumShield>} />
              <Route path="/settings/:guildId" element={<SettingsPage />} />
              <Route path="*" element={<Dashboard user={user} />} />
            </Routes>
          </div>
        </div>
      </main>
    </div>
  );
};

export default App;
