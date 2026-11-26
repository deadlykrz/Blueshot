const { Events } = require('discord.js');
const { Logger } = require('../utils/logger');

module.exports = {
    name: Events.InteractionCreate,
    async execute(interaction) {
        if (!interaction.isChatInputCommand()) return;
        Logger.trackCommand(interaction.client, interaction.guildId, interaction.user.username, interaction.commandName);
    }
};
