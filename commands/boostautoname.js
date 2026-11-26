const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boostautoname')
        .setDescription('Add a symbol to booster nicknames')
        .addStringOption(opt => opt.setName('symbol').setDescription('The symbol/emoji to append').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        let symbol;
        if (interaction.isMock) {
            const args = interaction.originalMessage.content.trim().split(/ +/).slice(1);
            if (!args[0]) {
                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ❌ Missing Argument\nPlease specify a symbol to append.`));
                return interaction.reply({ components: [err] });
            }
            symbol = args.join(' ');
        } else {
            symbol = interaction.options.getString('symbol');
        }

        db.set('boost_autoname', interaction.guildId, { symbol });

        const con = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> Boost Autoname Configured`),
            new TextDisplayBuilder().setContent(`Boosters will have **${symbol}** appended to their nicknames!`)
        );
        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
