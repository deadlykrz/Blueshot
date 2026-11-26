const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder } = require('discord.js');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('inviteinfo')
        .setDescription('Displays information about an invite code')
        .addStringOption(opt => opt.setName('code').setDescription('The invite code to check').setRequired(true)),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;
        const { ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

        const code = isInteraction ? message.options.getString('code') : args[0];
        if (!code) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Please provide an invite code.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        try {
            const invite = await guild.invites.fetch(code).catch(() => null);
            if (!invite) {
                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Invalid or expired invite code.`));
                return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
            }

            const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');

            const embed = new ContainerBuilder()
                .setAccentColor(0xFFFFFF)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`**Invite Invite | ${invite.code}**`),
                    new TextDisplayBuilder().setContent(`**Inviter:** <@${invite.inviter.id}> (\`${invite.inviter.username}\`)\n` +
                        `**Channel:** <#${invite.channelId}>\n` +
                        `**Uses:** \`${invite.uses}\` / \`${invite.maxUses || 'Unlimited'}\`\n` +
                        `**Expires:** ${invite.expiresAt ? `<t:${Math.floor(invite.expiresAt.getTime() / 1000)}:R>` : '`Never`'}\n` +
                        `**Created:** <t:${Math.floor(invite.createdTimestamp / 1000)}:R>`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`-# Requested by *${isInteraction ? message.user.username : message.author.username}* · Today at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`)
                );

            return isInteraction ? message.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 });
        } catch (e) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I don't have permission to fetch invite info.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    }
};
