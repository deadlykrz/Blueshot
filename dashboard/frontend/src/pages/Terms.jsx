import React from 'react';
import { Shield, ArrowLeft } from 'lucide-react';

const TermsOfService = ({ botUser }) => {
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
              {botUser?.global_name || botUser?.username || 'BLUESHOT'} TERMS OF SERVICE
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
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">1. Agreement to Terms</h2>
              <p>
                By adding The Blueshot to a Discord server, or by accessing the management dashboard, you agree to comply with and be bound by these Terms of Service. If you do not agree to these terms, you are not authorized to use our services.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">2. Acceptable Use Policy</h2>
              <p>You agree not to use the Bot or Dashboard to:</p>
              <ul className="list-disc pl-5 space-y-2">
                <li>Violate any local, national, or international laws or regulations.</li>
                <li>Abuse Discord's APIs, send spam messages, or carry out malicious activities that violate <a href="https://discord.com/guidelines" target="_blank" rel="noreferrer" className="text-primary hover:underline">Discord's Community Guidelines</a>.</li>
                <li>Attempt to reverse-engineer, exploit, or bypass anti-nuke whitelisting controls.</li>
              </ul>
              <p>Failure to comply with these guidelines may result in your server or user account being blacklisted from our service.</p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">3. System Limitations & Liability</h2>
              <p>
                The Blueshot is provided "as-is" and "as-available" without any express or implied warranty of any kind. 
              </p>
              <ul className="list-disc pl-5 space-y-2">
                <li>While our Anti-Nuke and Auto-Mod modules are engineered to mitigate destructive actions, we do not guarantee absolute protection against all zero-day API configurations or user-authorized administrative abuse.</li>
                <li>We are not responsible for any channel data loss, bans, configuration changes, or guild terminations resulting from your use of the bot or dashboard.</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">4. Billing & Premium Subscriptions</h2>
              <p>
                Certain dashboard modules and Anti-Nuke/Auto-Mod settings are premium features. By purchasing a premium subscription (The Blueshot), you agree to pay the fees and charges set forth. Subscription cancellations can be requested at any time and will take effect at the end of the billing cycle.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-black font-['Orbitron'] text-white uppercase tracking-wider">5. Discord Terms Compatibility</h2>
              <p>
                Your usage of our service must also comply with the official <a href="https://discord.com/terms" target="_blank" rel="noreferrer" className="text-primary hover:underline">Discord Terms of Service</a>. We are independent of Discord Inc., and our services are built utilizing their Developer API platform.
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

export default TermsOfService;
