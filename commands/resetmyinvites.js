const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('resetmyinvites')
        .setDescription('Clears your own invites in this guild'),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;

        db.delete('invites', `${guild.id}.${message.member.id}`);

        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Your invite statistics for this server have been reset.`));
        return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    }
};
