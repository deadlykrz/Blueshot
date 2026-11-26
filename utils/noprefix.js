const db = require('./database');

class NoPrefix {
    /**
     * @param {string} userId 
     * @param {number} durationDays 
     */
    static addUser(userId, durationDays = -1) {
        const expiry = durationDays === -1 ? -1 : Date.now() + (durationDays * 24 * 60 * 60 * 1000);
        const data = { addedAt: Date.now(), expiry };
        db.set('noprefix', userId, data);
    }

    /**
     * @param {string} userId 
     */
    static removeUser(userId) {
        db.delete('noprefix', userId);
    }

    /**
     * @param {string} userId 
     * @returns {boolean}
     */
    static isNoPrefix(userId) {
        const user = db.get('noprefix', userId, null);
        if (!user) return false;

        if (user.expiry !== -1 && user.expiry < Date.now()) {
            this.removeUser(userId); 
            return false;
        }
        return true;
    }

    /**
     * @param {string} userId 
     * @returns {object|null}
     */
    static getData(userId) {
        return db.get('noprefix', userId, null);
    }

    /**
     * @returns {string[]}
     */
    static getAllUsers() {
        // This is a bit heavier now as it scans the cache keys
        // But much safer for data integrity
        const allKeys = db.getAllKeysForModule('noprefix');
        return allKeys;
    }
}

module.exports = NoPrefix;
