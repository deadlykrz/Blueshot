const { Events, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');
const InviteTracker = require('../utils/inviteTracker');
const logger = require('../utils/logger');

module.exports = {
    name: Events.GuildMemberRemove,
    async execute(member) {
        if (!member.guild) return;

        // Update user count in presence immediately
        if (member.client.refreshPresenceUserCount) member.client.refreshPresenceUserCount();

        // ── MEMBER LOG ──────────────────────────────────────────────────────
        const joinedAt = member.joinedTimestamp ? `<t:${Math.floor(member.joinedTimestamp / 1000)}:R>` : 'Unknown';
        const roles = member.roles.cache
            .filter(r => r.id !== member.guild.id)
            .map(r => `<@&${r.id}>`)
            .join(', ') || 'None';

        await logger.log(
            member.guild,
            'member',
            '📤 Member Left',
            `**User:** <@${member.id}> (\`${member.user.tag}\`)\n` +
            `**ID:** \`${member.id}\`\n` +
            `**Joined:** ${joinedAt}\n` +
            `**Roles:** ${roles.length > 500 ? roles.slice(0, 500) + '…' : roles}\n` +
            `**Member Count:** \`${member.guild.memberCount}\``
        );

        // --- INVITE TRACKER SYSTEM ---
        await InviteTracker.trackLeave(member.guild.id, member.id);

        const logSettings = db.get('invite-logs', member.guild.id, { leaveChannel: null });
        if (logSettings.leaveChannel) {
            const logChan = member.guild.channels.cache.get(logSettings.leaveChannel);
            if (logChan) {
                const { ContainerBuilder, SectionBuilder, TextDisplayBuilder, ThumbnailBuilder, MessageFlags } = require('discord.js');
                const embed = new ContainerBuilder().setAccentColor(0xED4245); // Red for leave
                const section = new SectionBuilder().setThumbnailAccessory(new ThumbnailBuilder().setURL(member.user.displayAvatarURL({ size: 256, extension: 'png' })));
                
                section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`### 📤 Member Left`));
                
                if (member.user.bot) {
                    section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@${member.id}> (\`${member.user.tag}\`) left the server.`));
                    section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`*They were a bot.*`));
                } else {
                    const invData = db.get('inviter_map', `${member.guild.id}.${member.id}`, null);
                    if (invData && invData.inviterId) {
                        const inviterId = invData.inviterId;
                        const stats = InviteTracker.getStats(member.guild.id, inviterId);
                        const totalInvites = stats.total + (stats.bonus || 0) - (stats.fake || 0) - (stats.leave || 0);
                        
                        section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@${member.id}> (\`${member.user.tag}\`) left the server.`));
                        section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`They were invited by <@${inviterId}>, who now has \`${totalInvites}\` invites.`));
                    } else {
                        section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@${member.id}> (\`${member.user.tag}\`) left the server.`));
                        section.addTextDisplayComponents(new TextDisplayBuilder().setContent(`*I couldn't track who invited them.*`));
                    }
                }

                embed.addSectionComponents(section);
                embed.addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Member #${member.guild.memberCount} • ID: ${member.id}`));
                
                await logChan.send({ components: [embed], flags: MessageFlags.IsComponentsV2, allowedMentions: { users: [] } }).catch(() => { });
            }
        }

        // --- GOODBYE SYSTEM ---
        const welcomerSettings = db.get('welcomer', member.guild.id);
        if (welcomerSettings?.leave?.enabled && welcomerSettings.leave.channelId) {
            const channel = member.guild.channels.cache.get(welcomerSettings.leave.channelId);
            if (channel) {
                const WelcomerUI = require('../utils/welcomerUI');
                const leaveData = welcomerSettings.leave.data || { message: '{user} has left the server.' };
                const msg = WelcomerUI.replaceVars(leaveData.message || '{user} has left the server.', member, member.guild);
                channel.send({ content: msg }).catch(() => { });
            }
        }
    }
};
