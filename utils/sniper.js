const snipes = new Map();
const edits = new Map();

module.exports = {
    setSnipe: (guildId, channelId, message) => {
        const author = message.author || { id: 'Unknown', tag: 'Unknown User', displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' };
        
        snipes.set(`${guildId}_${channelId}`, {
            content: message.content || (message.embeds.length > 0 ? '*[Message contained Embeds]*' : message.attachments.size > 0 ? '*[Message contained Attachments]*' : '*[No Content]*'),
            author: {
                id: author.id,
                tag: author.tag || author.username || 'Unknown User',
                displayAvatarURL: (options) => (typeof author.displayAvatarURL === 'function') ? author.displayAvatarURL(options) : 'https://cdn.discordapp.com/embed/avatars/0.png'
            },
            timestamp: Date.now(),
            image: message.attachments.first()?.proxyURL || null
        });
    },

    getSnipe: (guildId, channelId) => snipes.get(`${guildId}_${channelId}`),
    
    setEdit: (guildId, channelId, oldMessage) => {
        const author = oldMessage.author || { id: 'Unknown', tag: 'Unknown User', displayAvatarURL: () => 'https://cdn.discordapp.com/embed/avatars/0.png' };
        
        edits.set(`${guildId}_${channelId}`, {
            content: oldMessage.content || (oldMessage.embeds.length > 0 ? '*[Message contained Embeds]*' : '*[No Content]*'),
            author: {
                id: author.id,
                tag: author.tag || author.username || 'Unknown User',
                displayAvatarURL: (options) => (typeof author.displayAvatarURL === 'function') ? author.displayAvatarURL(options) : 'https://cdn.discordapp.com/embed/avatars/0.png'
            },
            timestamp: Date.now()
        });
    },

    getEdit: (guildId, channelId) => edits.get(`${guildId}_${channelId}`)
};

