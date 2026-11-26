const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unsetboost')
        .setDescription('Disable server boost announcements')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        db.delete('boost_config', interaction.guildId);

        const con = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> Boost Announcements Disabled`),
            new TextDisplayBuilder().setContent(`I will no longer send messages when someone boosts the server.`)
        );
        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
