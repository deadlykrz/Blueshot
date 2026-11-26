const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    category: 'Voice',
    data: new SlashCommandBuilder()
        .setName('vcunmute')
        .setDescription('Server unmute a member in a voice channel')
        .addUserOption(option => 
            option.setName('target')
                .setDescription('The member to unmute')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.MuteMembers),
    async execute(interaction) {
        const member = interaction.options.getMember('target');
        
        if (!member) {
            return interaction.reply({ content: 'Member not found.', flags: MessageFlags.Ephemeral });
        }

        if (!member.voice.channel) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** <@${member.id}> is not in a voice channel.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        if (!member.voice.serverMute) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** <@${member.id}> is not server muted.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        try {
            await member.voice.setMute(false);
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Server unmuted <@${member.id}>.`));
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I don't have permission to unmute members in voice channels.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
