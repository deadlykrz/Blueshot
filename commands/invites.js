const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize, SectionBuilder, EmbedBuilder } = require('discord.js');
const InviteTracker = require('../utils/inviteTracker');

module.exports = {
    category: 'Invite',
    allowNoSubcommand: true,
    data: new SlashCommandBuilder()
        .setName('invites')
        .setDescription('View the invite statistics of a member')
        .addSubcommand(sub => sub.setName('help').setDescription('Show all invites prefix commands'))
        .addUserOption(opt => opt.setName('target').setDescription('The member to check')),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        
        let sub = null;
        try { sub = isInteraction ? message.options.getSubcommand() : null; } catch (e) { }

        if (sub === 'help') {
            const db = require('../utils/database');
            const interaction = message;
            const prefixData = db.get('prefixes', interaction.guild?.id || 'global', { prefix: process.env.PREFIX || '?' });
            const prefix = prefixData.prefix || process.env.PREFIX || '?';

            const embed = new EmbedBuilder()
                .setTitle('<:Invite:1562333968689406045> Invites Commands (Prefix)')
                .setColor('#2b2d31')
                .setDescription(`These commands are available via prefix (e.g. \`${prefix}invites\`, \`${prefix}setjoinchannel\`):\n\n` +
                    '**Invite Info & Management**\n' +
                    `\`${prefix}invites\` - Check your or another member's invites\n` +
                    `\`${prefix}inviter\` - Find out who invited a member\n` +
                    `\`${prefix}inviteinfo\` - Get info about a specific invite code\n` +
                    `\`${prefix}addinvites\` - Add bonus invites to a member\n` +
                    `\`${prefix}removeinvites\` - Remove bonus invites from a member\n` +
                    `\`${prefix}clearinvites\` - Clear all invites for a member\n` +
                    `\`${prefix}resetmyinvites\` - Reset your own invites\n\n` +
                    '**Invite Tracker Logging (Welcome/Leave)**\n' +
                    `\`${prefix}setjoinchannel\` - Set channel for invite logger join messages\n` +
                    `\`${prefix}unsetwelcomechannel\` - Disable join logger\n` +
                    `\`${prefix}setleavechannel\` - Set channel for invite logger leave messages\n` +
                    `\`${prefix}unsetleavechannel\` - Disable leave logger`
                );

            return isInteraction ? interaction.reply({ embeds: [embed] }) : message.reply({ embeds: [embed] });
        }

        const guild = message.guild;

        let targetMember = null;
        if (isInteraction) {
            targetMember = message.options.getMember('target') || message.member;
        } else {
            targetMember = message.mentions.members.first() || (args && args.length > 0 ? await guild.members.fetch(args[0]).catch(() => null) : null) || message.member;
        }

        const stats = InviteTracker.getStats(guild.id, targetMember.id);
        const total = stats.total + (stats.bonus || 0) - (stats.fake || 0) - (stats.leave || 0);

        const section = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**👤 ${targetMember.displayName} has ${total} invites**\n\n**Joins** : ${stats.total}\n**Left** : ${stats.leave}\n**Fake** : ${stats.fake}\n**Rejoins** : ${stats.rejoin || 0} (7d)`),

            )
            .setThumbnailAccessory(
                new ThumbnailBuilder().setURL(targetMember.user.displayAvatarURL({ forceStatic: false }))
            );

        const embed = new ContainerBuilder()
            .setAccentColor(0xFFFFFF)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**Invite log**`)
            )
            .addSectionComponents(section)
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`> <:info:1562333958090399816> Discover new events [here](https://discord.gg/3HYkqmuVth)!`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Requested by *${isInteraction ? message.user.username : message.author.username}* · Today at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`)
            );

        return isInteraction ? message.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 });
    }
};
