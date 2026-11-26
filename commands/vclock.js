const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, PermissionFlagsBits } = require('discord.js');

module.exports = {
    category: 'Voice',
    data: new SlashCommandBuilder()
        .setName('vclock')
        .setDescription('Lock a voice channel')
        .addChannelOption(option =>
            option.setName('channel')
                .setDescription('The voice channel to lock (defaults to current)')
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
            await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, { Connect: false });
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Locked voice channel **${channel.name}**.`));
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I don't have permission to lock that channel.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
