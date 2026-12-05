const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits, ChannelType } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('setleavechannel')
        .setDescription('Set the channel for member leave messages')
        .addChannelOption(opt => opt.setName('channel').setDescription('The channel to send leave messages').addChannelTypes(ChannelType.GuildText).setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;

        let channel = null;
        if (isInteraction) {
            channel = message.options.getChannel('channel') || message.channel;
        } else {
            channel = message.mentions.channels.first() || guild.channels.cache.get(args[0]) || message.channel;
        }

        if (channel.type !== ChannelType.GuildText) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Please provide a valid text channel.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        const settings = db.get('invite-logs', guild.id, { leaveChannel: null });
        settings.leaveChannel = channel.id;
        db.set('invite-logs', guild.id, settings);

        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const success = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## Blueshot leave logger`),
                new TextDisplayBuilder().setContent(`The Departure Channel Has Been Set To <#${channel.id}> !\nAll Leaves Will Now Go There!`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Today at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`)
            );
        return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    }
};
