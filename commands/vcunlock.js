const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    category: 'Voice',
    data: new SlashCommandBuilder()
        .setName('vcunlock')
        .setDescription('Unlock a voice channel')
        .addChannelOption(option =>
            option.setName('channel')
                .setDescription('The voice channel to unlock (defaults to current)')
                .addChannelTypes(2, 13) // Voice and Stage
                .setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
    async execute(interaction) {
        const channel = interaction.options.getChannel('channel') || interaction.member.voice.channel;
        
        if (!channel) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Please specify a channel or join one.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        try {
            await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { Connect: null });
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Unlocked voice channel **${channel.name}**.`));
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I don't have permission to unlock that channel.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
