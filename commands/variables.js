const { SlashCommandBuilder, MessageFlags } = require('discord.js');
const WelcomerUI = require('../utils/welcomerUI');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('variables')
        .setDescription('Displays the available placeholders for custom messages'),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const builder = WelcomerUI.buildVariableLibrary();
        
        return isInteraction ? message.reply({ components: [builder], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [builder], flags: MessageFlags.IsComponentsV2 });
    }
};
