const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('unsetwelcomechannel')
        .setDescription('Disable welcome messages by unsetting the channel')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;

        const settings = db.get('invite-logs', guild.id, { joinChannel: null });
        settings.joinChannel = null;
        db.set('invite-logs', guild.id, settings);

        const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const success = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## Sentinel join logger`),
                new TextDisplayBuilder().setContent(`Invite Join logging has been disabled.`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Today at ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}`)
            );
        return isInteraction ? message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    }
};
