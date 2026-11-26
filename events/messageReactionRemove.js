const { Events } = require('discord.js');
const giveawayManager = require('../utils/giveawayManager');

module.exports = {
    name: Events.MessageReactionRemove,
    async execute(reaction, user) {
        // Fetch partial reaction
        if (reaction.partial) {
            try {
                await reaction.fetch();
            } catch (error) {
                if (error.code !== 50001 && error.code !== 10008) {
                    console.error('Something went wrong when fetching the reaction:', error);
                }
                return;
            }
        }

        // Fetch partial message (needed after bot restarts)
        if (reaction.message.partial) {
            try {
                await reaction.message.fetch();
            } catch (error) {
                if (error.code !== 50001 && error.code !== 10008) {
                    console.error('Something went wrong when fetching the message:', error);
                }
                return;
            }
        }

        await giveawayManager.handleReactionRemove(reaction, user);

        // --- REACTION ROLES ---
        if (user.bot || !reaction.message.guild) return;

        const db = require('../utils/database');
        const rrData = db.get('reactionroles', reaction.message.guild.id, {});
        const messageId = reaction.message.id;

        if (rrData[messageId]) {
            // Use the emoji's snowflake ID for custom emojis, or the unicode name for standard emojis
            const emojiKey = reaction.emoji.id || reaction.emoji.name;
            const reactions = rrData[messageId].reactions;

            // Direct lookup by emoji ID/name
            let roleId = reactions[emojiKey];

            // Fallback: if it's a cloned emoji (name is viora_<originalId>), resolve by original ID
            if (!roleId && reaction.emoji.name && reaction.emoji.name.startsWith('viora_')) {
                const originalId = reaction.emoji.name.replace('viora_', '');
                roleId = reactions[originalId];
            }

            if (roleId) {
                const member = await reaction.message.guild.members.fetch(user.id).catch(() => null);
                if (member) {
                    await member.roles.remove(roleId).catch(err => {
                        console.error(`[RR] Failed to remove role ${roleId} from ${user.id}:`, err.message);
                    });
                }
            }
        }
    }
}
