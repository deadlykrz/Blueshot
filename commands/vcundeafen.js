const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    category: 'Voice',
    data: new SlashCommandBuilder()
        .setName('vcundeafen')
        .setDescription('Server undeafen a member in a voice channel')
        .addUserOption(option => 
            option.setName('target')
                .setDescription('The member to undeafen')
                .setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.DeafenMembers),
    async execute(interaction) {
        const member = interaction.options.getMember('target');
        
        if (!member) {
            return interaction.reply({ content: 'Member not found.', flags: MessageFlags.Ephemeral });
        }

        if (!member.voice.channel) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** <@${member.id}> is not in a voice channel.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        if (!member.voice.serverDeaf) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** <@${member.id}> is not server deafened.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        try {
            await member.voice.setDeaf(false);
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Server undeafened <@${member.id}>.`));
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I don't have permission to undeafen members in voice channels.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
