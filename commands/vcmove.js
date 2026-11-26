const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');

module.exports = {
    category: 'Voice',
    data: new SlashCommandBuilder()
        .setName('vcmove')
        .setDescription('Move members between voice channels')
        .addSubcommand(sub =>
            sub.setName('user')
                .setDescription('Move a specific member to another voice channel')
                .addUserOption(opt => opt.setName('target').setDescription('The member to move').setRequired(true))
                .addChannelOption(opt => opt.setName('channel').setDescription('The target voice channel').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice).setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('all')
                .setDescription('Move everyone in your voice channel to another channel')
                .addChannelOption(opt => opt.setName('channel').setDescription('The target voice channel').addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice).setRequired(true))
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.MoveMembers),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;
        const member = isInteraction ? message.member : message.member;
        const { ContainerBuilder, TextDisplayBuilder, MessageFlags, ChannelType } = require('discord.js');

        // HELP UI (If no args provided for prefix command)
        if (!isInteraction && (!args || args.length < 2)) {
            const prefix = require('../utils/database').get('prefixes', guild.id, { prefix: '?' }).prefix;
            const help = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 🛠️ INTERFACE | VCMOVE`),
                    new TextDisplayBuilder().setContent(`\`${prefix}vcmove [member/all] [target_channel]\``),
                    new TextDisplayBuilder().setContent(`---`),
                    new TextDisplayBuilder().setContent(`**Parameters**\n` +
                        `**[member]** · Mention a member or provide their ID to move them.\n` +
                        `**[all]** · Move everyone in your current voice channel to the target channel.\n` +
                        `**[target_channel]** · Mention a voice channel or provide its ID.`)
                );
            return message.reply({ components: [help], flags: MessageFlags.IsComponentsV2 });
        }

        let targetMember = null;
        let targetChannel = null;
        let isAll = false;

        if (isInteraction) {
            const subcommand = message.options.getSubcommand();
            if (subcommand === 'user') {
                targetMember = message.options.getMember('target');
                targetChannel = message.options.getChannel('channel');
            } else {
                isAll = true;
                targetChannel = message.options.getChannel('channel');
            }
        } else {
            // Prefix Parsing
            const targetStr = args[0].toLowerCase();
            const channelStr = args[1];

            if (targetStr === 'all') {
                isAll = true;
            } else {
                targetMember = message.mentions.members.first() || await guild.members.fetch(targetStr).catch(() => null);
            }

            targetChannel = message.mentions.channels.first() || await guild.channels.fetch(channelStr.replace(/[<#>]/g, '')).catch(() => null);
        }

        // VALIDATION
        if (!isAll && (!targetMember || !targetMember.voice.channel)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Member not found or not in a voice channel.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        if (!targetChannel || (targetChannel.type !== ChannelType.GuildVoice && targetChannel.type !== ChannelType.GuildStageVoice)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Invalid target voice channel.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        // EXECUTION
        try {
            if (isAll) {
                const currentChannel = message.member.voice.channel;
                if (!currentChannel) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** You must be in a voice channel to move others.`));
                    return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
                }

                const members = currentChannel.members;
                let movedCount = 0;
                for (const [id, m] of members) {
                    try {
                        await m.voice.setChannel(targetChannel);
                        movedCount++;
                    } catch (e) { }
                }

                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Moved **${movedCount}** members to **${targetChannel.name}**.`));
                return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
            } else {
                await targetMember.voice.setChannel(targetChannel);
                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Moved <@${targetMember.id}> to **${targetChannel.name}**.`));
                return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
            }
        } catch (e) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Failed to move member(s). Check permissions.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
