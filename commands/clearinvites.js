const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('clearinvites')
        .setDescription('Clears all invite statistics of a member or the entire guild')
        .addUserOption(opt => opt.setName('target').setDescription('The member to clear (Leave empty to clear guild)')),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;

        if (!message.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** You need 'Manage Server' permission to use this.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        let targetMember = null;
        if (isInteraction) {
            targetMember = message.options.getMember('target');
        } else if (args && args[0]) {
            targetMember = message.mentions.members.first() || await guild.members.fetch(args[0]).catch(() => null);
        }

        if (targetMember) {
            db.delete('invites', `${guild.id}.${targetMember.id}`);
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Cleared all invite stats for <@${targetMember.id}>.`));
            return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } else {
            // Guild clear
            const allKeys = db.getAllKeysForModule('invites');
            const guildKeys = allKeys.filter(k => k.startsWith(`${guild.id}.`));
            for (const key of guildKeys) {
                await db.delete('invites', key);
            }
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Cleared ALL invite statistics for this server.`));
            return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }
    }
};
