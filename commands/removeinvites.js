const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');
const InviteTracker = require('../utils/inviteTracker');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('removeinvites')
        .setDescription('Removes bonus invites from a user')
        .addUserOption(opt => opt.setName('target').setDescription('The user to remove invites from').setRequired(true))
        .addIntegerOption(opt => opt.setName('amount').setDescription('Number of invites to remove').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;

        let targetMember = null;
        let amount = 0;

        if (isInteraction) {
            targetMember = message.options.getMember('target');
            amount = message.options.getInteger('amount');
        } else {
            targetMember = message.mentions.members.first() || await guild.members.fetch(args[0]).catch(() => null);
            amount = parseInt(args[1]);
        }

        if (!targetMember || isNaN(amount)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Please provide a valid user and amount.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        await InviteTracker.addBonus(guild.id, targetMember.id, -amount);

        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Removed \`${amount}\` bonus invites from <@${targetMember.id}>.`));
        return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    }
};
