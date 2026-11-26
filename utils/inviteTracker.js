const { Collection } = require('discord.js');
const db = require('./database');

/**
 * 🛰️ The Blueshot | INVITE TRACKER ENGINE
 * Precise tracking of member invites, fake detections, and leave tracking.
 */
class InviteTracker {
    constructor() {
        this.invites = new Collection(); // guildId -> Collection(code -> uses)
    }

    /**
     * Cache all invites for a guild
     */
    async cacheInvites(guild) {
        if (!guild.members.me.permissions.has('ManageGuild')) return;
        try {
            const guildInvites = await guild.invites.fetch();
            const cache = new Collection();
            guildInvites.forEach(inv => cache.set(inv.code, inv.uses));
            this.invites.set(guild.id, cache);
        } catch (e) {
            console.error(`[INVITE CACHE] Failed for ${guild.id}:`, e.message);
        }
    }

    /**
     * Detect who invited a member
     */
    async findInviter(member) {
        const guild = member.guild;
        if (!guild.members.me.permissions.has('ManageGuild')) return null;

        try {
            const currentInvites = await guild.invites.fetch().catch(() => new Collection());
            const cachedInvites = this.invites.get(guild.id) || new Collection();
            
            // Always update cache for next time
            this.invites.set(guild.id, currentInvites.mapValues(i => i.uses));

            // If it was completely uncached, we can't reliably determine the invite, but we proceed anyway just in case
            const invite = currentInvites.find(i => i.uses > (cachedInvites.get(i.code) || 0));
            if (!invite) {
                // Check for Vanity URL
                if (guild.features.includes('VANITY_URL')) {
                    const vanity = await guild.fetchVanityData().catch(() => null);
                    if (vanity && vanity.uses > (this.invites.get(`${guild.id}_vanity`) || 0)) {
                        this.invites.set(`${guild.id}_vanity`, vanity.uses);
                        return { code: 'Vanity', inviter: null };
                    }
                }
                return null;
            }

            return {
                code: invite.code,
                inviter: invite.inviter,
                uses: invite.uses
            };
        } catch (e) {
            console.error(`[INVITE TRACK] Error:`, e.message);
            return null;
        }
    }

    /**
     * Database Operations
     */
    getStats(guildId, userId) {
        const stats = db.get('invites', `${guildId}.${userId}`, {
            total: 0,
            fake: 0,
            leave: 0,
            bonus: 0,
            rejoin: 0,
            invitedList: []
        });
        return stats;
    }

    async addInvite(guildId, inviterId, targetId, code) {
        const stats = this.getStats(guildId, inviterId);
        if (stats.invitedList.includes(targetId)) {
            stats.rejoin++;
        } else {
            stats.total++;
            stats.invitedList.push(targetId);
        }
        db.set('invites', `${guildId}.${inviterId}`, stats);
        
        // Track the relation (who invited whom)
        db.set('inviter_map', `${guildId}.${targetId}`, { inviterId, code });
    }

    async trackLeave(guildId, userId) {
        const relation = db.get('inviter_map', `${guildId}.${userId}`, null);
        if (relation) {
            const stats = this.getStats(guildId, relation.inviterId);
            stats.leave++;
            db.set('invites', `${guildId}.${relation.inviterId}`, stats);
        }
    }

    async addBonus(guildId, userId, amount) {
        const stats = this.getStats(guildId, userId);
        stats.bonus += amount;
        db.set('invites', `${guildId}.${userId}`, stats);
    }
}

module.exports = new InviteTracker();
