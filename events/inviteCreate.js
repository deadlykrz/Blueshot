const { Events } = require('discord.js');
const InviteTracker = require('../utils/inviteTracker');

module.exports = {
    name: Events.InviteCreate,
    async execute(invite) {
        if (!invite.guild) return;
        await InviteTracker.cacheInvites(invite.guild);
    }
};
