const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('inviter')
        .setDescription('Displays the inviter of a server member')
        .addUserOption(opt => opt.setName('target').setDescription('The member to check')),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;

        let targetMember = null;
        if (isInteraction) {
            targetMember = message.options.getMember('target') || message.member;
        } else {
            targetMember = message.mentions.members.first() || await guild.members.fetch(args[0]).catch(() => null) || message.member;
        }

        const invData = db.get('inviter_map', `${guild.id}.${targetMember.id}`, null);

        if (!invData) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I couldn't find who invited <@${targetMember.id}>.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        const inviterMember = guild.members.cache.get(invData.inviterId);
        const inviterName = inviterMember ? inviterMember.displayName : `ID: ${invData.inviterId}`;

        const embed = new ContainerBuilder()
            .setAccentColor(0xFFFFFF)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## Inviter information`),
                new TextDisplayBuilder().setContent(`${targetMember.displayName} was invited by <@${invData.inviterId}>\n${targetMember.displayName} Joined : <t:${Math.floor(targetMember.joinedTimestamp / 1000)}:R>`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# <t:${Math.floor(Date.now() / 1000)}:f>`)
            );

        return isInteraction ?
            message.reply({ components: [embed], flags: MessageFlags.IsComponentsV2, allowedMentions: { users: [] } }) :
            message.reply({ components: [embed], flags: MessageFlags.IsComponentsV2, allowedMentions: { users: [] } });
    }
};
