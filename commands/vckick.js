const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    category: 'Voice',
    data: new SlashCommandBuilder()
        .setName('vckick')
        .setDescription('Kick a member from a voice channel')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The member to kick from voice')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.MoveMembers),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

        let targetMember = null;
        if (isInteraction) {
            targetMember = message.options.getMember('target');
        } else {
            if (!args || args.length === 0) {
                const prefix = require('../utils/database').get('prefixes', message.guild.id, { prefix: '?' }).prefix;
                const help = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`## 🛠️ INTERFACE | VCKICK\n\`${prefix}vckick [@member/ID]\``));
                return message.reply({ components: [help], flags: MessageFlags.IsComponentsV2 });
            }
            targetMember = message.mentions.members.first() || await message.guild.members.fetch(args[0]).catch(() => null);
        }

        if (!targetMember) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Member not found.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        if (!targetMember.voice.channel) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** <@${targetMember.id}> is not in a voice channel.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        try {
            const channelName = targetMember.voice.channel.name;
            await targetMember.voice.setChannel(null);
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Disconnected <@${targetMember.id}> from **${channelName}**.`));
            return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I don't have permission to kick this member.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
