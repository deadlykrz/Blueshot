const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    category: 'Voice',
    data: new SlashCommandBuilder()
        .setName('vcmute')
        .setDescription('Server mute a member in a voice channel')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The member to mute')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.MuteMembers),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

        let targetMember = null;
        if (isInteraction) {
            targetMember = message.options.getMember('target');
        } else {
            if (!args || args.length === 0) {
                const prefix = require('../utils/database').get('prefixes', message.guild.id, { prefix: '?' }).prefix;
                const help = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`## 🛠️ INTERFACE | VCMUTE\n\`${prefix}vcmute [@member/ID]\``));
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
            await targetMember.voice.setMute(true);
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Server muted <@${targetMember.id}>.`));
            return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Failed to mute member.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
