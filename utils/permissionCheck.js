/**
 * 🛡️ The Blueshot Bot Rank Authorization Engine
 * Ported from Groove-UI for High-Fidelity Staff Management
 */

async function checkBotRank(userId, requiredRank, client, commandName = null) {
    const db = require('./database');
    const hierarchy = ['User', 'VIP', 'Staff', 'Admin', 'Developer', 'Owner'];
    
    const ownerId = process.env.OWNER_ID;
    const isBotOwner = userId === ownerId;

    if (isBotOwner) return true;

    // Get profile from Blueshot Database (GLOBAL scope for cross-server ranks)
    const profile = db.get('bot_profiles', userId, { rank: 'User', badges: [], deniedCommands: [], allowedCommands: [] });

    // Elevate Developer to Owner-level bypass
    if (profile.rank === 'Developer' || profile.rank === 'Owner') return true;

    let userRank = (profile.rank === 'Owner' && !isBotOwner) ? 'User' : (profile.rank || 'User');
    
    // Normalization: Handle pluralized or case-mismatched ranks
    const normalizedRank = hierarchy.find(r => 
        r.toLowerCase() === userRank.toLowerCase() || 
        r.toLowerCase() === userRank.toLowerCase().replace(/s$/, '')
    );
    if (normalizedRank) userRank = normalizedRank;

    let highestIndex = hierarchy.indexOf(userRank);

    // Badge-based rank elevation (Groove Logic)
    if (profile.badges && Array.isArray(profile.badges)) {
        profile.badges.forEach(badge => {
            // Clean badge string to find rank name
            const badgeName = badge.includes(':') ? badge.split(':')[1].replace(/[^a-z0-9]/gi, '') : badge.replace(/[^a-z0-9]/gi, '');
            const matchedRank = hierarchy.find(r => r.toLowerCase() === badgeName.toLowerCase());
            if (matchedRank) {
                const rankIndex = hierarchy.indexOf(matchedRank);
                if (rankIndex > highestIndex) {
                    highestIndex = rankIndex;
                    userRank = matchedRank;
                }
            }
        });
    }

    // Command-specific overrides
    if (commandName) {
        const cmd = commandName.toLowerCase();
        if (profile.deniedCommands?.includes(cmd)) return false;
        if (profile.allowedCommands?.includes(cmd)) return true;

        // Rank-level permission overrides
        const rankPerm = db.get('rank_permissions', userRank, { deniedCommands: [], allowedCommands: [] });
        if (rankPerm.deniedCommands?.includes(cmd)) return false;
        if (rankPerm.allowedCommands?.includes(cmd)) return true;
    }

    const requiredIndex = hierarchy.indexOf(requiredRank);
    return highestIndex >= requiredIndex;
}

module.exports = { checkBotRank };
