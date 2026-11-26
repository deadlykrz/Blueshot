const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unhideall')
        .setDescription('Restore visibility to all channels')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        const waitMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:loader:1562334042517544980> **Processing...** Restoring visibility for all channels.`));
        await interaction.reply({ components: [waitMsg], flags: MessageFlags.IsComponentsV2 });

        let count = 0;
        const channels = await interaction.guild.channels.fetch();

        for (const channel of channels.values()) {
            if (!channel) continue;
            try {
                await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
                    ViewChannel: true
                }, { reason: `Unhideall by ${interaction.user.tag}` });
                count++;
            } catch (e) { }
        }

        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Bulk Action Complete:** Successfully unhid **${count}** channels.`));
        return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    },
};
