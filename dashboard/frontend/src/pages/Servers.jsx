import React, { useState, useEffect } from 'react';
import { Search, Server, ShieldCheck, ChevronRight, LayoutGrid, List } from 'lucide-react';
import { motion } from 'framer-motion';
import axios from 'axios';
import { Link, useSearchParams } from 'react-router-dom';

const ServerCard = ({ guild, redirect }) => {
  const targetPath = redirect === 'music' ? `/music/${guild.id}` : `/security/${guild.id}`;
  
  return (
    <motion.div 
      whileHover={{ y: -5 }}
      className="glass-card p-6 flex flex-col group relative overflow-hidden"
    >
      <div className="absolute top-0 right-0 w-32 h-32 -mr-16 -mt-16 bg-white/5 blur-3xl group-hover:bg-primary/10 transition-colors"></div>
      
      <div className="flex items-center gap-4 mb-6">
        <div className="w-16 h-16 bg-black border border-white/5 overflow-hidden shadow-neon-sm group-hover:shadow-neon transition-all duration-500">
          {guild.icon ? (
            <img 
              src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png`} 
              alt={guild.name} 
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-primary/5 text-primary font-black text-xl font-['Orbitron']">
              {guild.name.charAt(0)}
            </div>
          )}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-black font-['Orbitron'] text-base text-white group-hover:text-primary transition-colors leading-tight uppercase tracking-tighter truncate whitespace-nowrap">
            {guild.name}
          </h3>
        </div>
      </div>

      <div className="flex items-center justify-between mt-auto pt-4 border-t border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
          <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest font-['Orbitron']">Bot Active</span>
        </div>
        <Link 
          to={targetPath}
          className="btn-geometric btn-geometric-outline px-6 py-2.5 flex items-center justify-center gap-2 group/btn"
        >
          {redirect === 'music' ? 'Control' : 'Manage'} <ChevronRight size={14} className="group-hover/btn:translate-x-1 transition-transform" />
        </Link>
      </div>
    </motion.div>
  );
};

const Servers = () => {
  const [guilds, setGuilds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [searchParams] = useSearchParams();
  const redirect = searchParams.get('redirect');

  useEffect(() => {
    fetchGuilds();
  }, []);

  const fetchGuilds = async () => {
    try {
      const res = await axios.get('/api/user/guilds');
      setGuilds(res.data);
    } catch (err) {
      console.error('Failed to fetch guilds:', err);
    } finally {
      setLoading(false);
    }
  };

  const filteredGuilds = guilds.filter(g => 
    g.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-700">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-4xl font-black font-['Orbitron'] tracking-[0.2em] mb-2 uppercase">
            My <span className="text-primary glow-text">Servers</span>
          </h1>
          <p className="text-gray-500 font-bold text-xs uppercase tracking-[0.3em] font-['Rajdhani'] opacity-60">
            {redirect === 'music' ? 'Select an Uplink for Audio Control' : 'Authorized Uplinks & Active Nodes'}
          </p>
        </div>

        <div className="relative group">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-gray-500 group-focus-within:text-primary transition-colors">
            <Search size={18} />
          </div>
          <input 
            type="text" 
            placeholder="Search servers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full md:w-[350px] bg-card/40 border border-white/5 pl-12 pr-4 py-4 text-[10px] font-black uppercase tracking-widest placeholder:text-gray-600 outline-none focus:border-primary/30 focus:bg-card/60 transition-all backdrop-blur-md font-['Orbitron']"
            style={{ clipPath: 'polygon(12px 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%, 0 12px)' }}
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <div key={i} className="glass-card p-6 h-[200px] animate-pulse bg-white/5"></div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredGuilds.map(guild => (
            <ServerCard key={guild.id} guild={guild} redirect={redirect} />
          ))}
          
          {filteredGuilds.length === 0 && (
            <div className="col-span-full py-32 flex flex-col items-center justify-center text-center glass-card border-dashed">
              <div 
                className="w-20 h-20 bg-white/5 flex items-center justify-center mb-6 border border-white/5"
                style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
              >
                <Server size={32} className="text-gray-600" />
              </div>
              <h3 className="text-xl font-black font-['Orbitron'] mb-2 uppercase">No servers found</h3>
              <p className="text-xs text-gray-500 font-bold uppercase tracking-widest max-w-sm">
                We couldn't find any servers where you have administrative permissions.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Servers;
