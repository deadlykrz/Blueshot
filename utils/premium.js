const db = require('./database');

class Premium {
    /**
     * @param {string} guildId 
     * @returns {boolean}
     */
    static isPremiumGuild(guildId) {
        const guild = db.get('premium_guild', guildId, null);
        if (!guild) return false;

        // Check expiry
        if (guild.expiry !== -1 && guild.expiry < Date.now()) {
            this.removePremiumGuild(guildId);
            return false;
        }
        return true;
    }

    /**
     * @param {string} userId 
     * @returns {boolean}
     */
    static isPremiumUser(userId) {
        // Automatically grant premium to Owners and Developers
        const botProfile = db.get('bot_profiles', userId, { rank: 'User' });
        if (botProfile.rank === 'Owner' || botProfile.rank === 'Developer' || userId === process.env.OWNER_ID) {
            return true;
        }

        const user = db.get('premium_user', userId, null);
        if (!user) return false;

        // Check expiry
        if (user.expiry !== -1 && user.expiry < Date.now()) {
            this.removePremiumUser(userId);
            return false;
        }
        return true;
    }

    static addPremiumGuild(guildId, durationDays = -1) {
        const expiry = durationDays === -1 ? -1 : Date.now() + (durationDays * 24 * 60 * 60 * 1000);
        db.set('premium_guild', guildId, { addedAt: Date.now(), expiry });
    }

    static removePremiumGuild(guildId) {
        db.delete('premium_guild', guildId);
    }

    static addPremiumUser(userId, durationDays = -1) {
        const expiry = durationDays === -1 ? -1 : Date.now() + (durationDays * 24 * 60 * 60 * 1000);
        db.set('premium_user', userId, { addedAt: Date.now(), expiry });
    }

    static removePremiumUser(userId) {
        db.delete('premium_user', userId);
    }

    static getGuildStatus(guildId) {
        return db.get('premium_guild', guildId, null);
    }

    static getUserStatus(userId) {
        return db.get('premium_user', userId, null);
    }

    static getStatus(id) {
        return this.getUserStatus(id) || this.getGuildStatus(id);
    }
}

module.exports = Premium;
