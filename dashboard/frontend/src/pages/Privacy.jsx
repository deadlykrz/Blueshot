import React from 'react';
import { Shield, ArrowLeft } from 'lucide-react';

const PrivacyPolicy = ({ botUser }) => {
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
              <Shield size={20} className="text-black" />
            </div>
            <span className="text-xl font-black font-['Orbitron'] tracking-wider uppercase text-white">
              {botUser?.global_name || botUser?.username || 'SENTINEL'} PRIVACY POLICY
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

        <div
          className="p-[1px] bg-gradient-to-br from-primary/30 via-white/5 to-primary/5 shadow-[0_15px_40px_rgba(0,0,0,0.8)]"
          style={{ clipPath: 'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)' }}
        >
          <div
            className="bg-[#080808]/95 backdrop-blur-2xl p-10 space-y-8 text-sm text-gray-400 font-medium leading-relaxed font-['Outfit']"
            style={{ clipPath: 'polygon(16px 0, 100% 0, 100% calc(100% - 16px), calc(100% - 16px) 100%, 0 100%, 0 16px)' }}
          >
            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">1. Overview</h2>
              <p>
                This Privacy Policy describes how The Blueshot ("we", "our", "the Bot") collects, processes, and stores data when you integrate the bot into your Discord guilds or use our management dashboard. We are committed to complying with the Discord Developer Terms of Service and Developer Policy.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">2. Data We Collect</h2>
              <p>To provide security, moderation, and guild management features, we collect and store the following metadata:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li><strong className="text-white">Discord Guild Data:</strong> Server IDs, role IDs, channel IDs, configuration permissions, and general guild metadata.</li>
                <li><strong className="text-white">User Data:</strong> Discord User IDs, usernames, avatars, and interaction statuses to verify administrative access.</li>
                <li><strong className="text-white">System logs:</strong> Event logs of administrative moderation actions, configuration alterations, and anti-nuke audit logs to keep your server secure.</li>
              </ul>
              <p className="mt-2 text-xs border-l-2 border-primary pl-3 py-1 bg-primary/5 text-primary">
                Note: We do not read, store, or process message contents, private DM contents, or credentials, except configured Auto-Responder triggers.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">3. How We Use Data</h2>
              <p>Data collected is used exclusively for functional operations:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Validating and enforcing server-specific configurations (Anti-Nuke whitelists, auto-mod settings, logging channels).</li>
                <li>Processing reaction roles, ticket queues, welcome layouts, and premium/basic plan structures.</li>
                <li>Tracking raid prevention activities to display audit charts on the dashboard.</li>
              </ul>
              <p>We do not sell, rent, or lease server configurations or user metadata to third parties.</p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">4. Data Retention & Deletion</h2>
              <p>
                Guild configurations are retained for the duration that The Blueshot remains a member of your server. If the bot is removed (kicked/banned) or you request manual deletion, your guild's settings and logs will be permanently deleted from our database systems. 
              </p>
              <p>
                To request manual deletion of user configurations, please contact our support team.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">5. Discord Policy Compliance</h2>
              <p>
                Our services are aligned with the official <a href="https://discord.com/developers/docs/policies-and-agreements/developer-terms-of-service" target="_blank" rel="noreferrer" className="text-primary hover:underline">Discord Developer Terms of Service</a> and <a href="https://discord.com/developers/docs/policies-and-agreements/developer-policy" target="_blank" rel="noreferrer" className="text-primary hover:underline">Developer Policy</a>.
              </p>
            </section>
          </div>
        </div>

        <div className="text-center text-xs text-gray-500 font-bold uppercase tracking-wider">
          Last updated: {new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
