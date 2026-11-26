const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boost')
        .setDescription('Boost Management Commands')
        .addSubcommand(sub => sub.setName('help').setDescription('Show all boost prefix commands')),

    async execute(interaction) {
        const db = require('../utils/database');
        const prefixData = db.get('prefixes', interaction.guild?.id || 'global', { prefix: process.env.PREFIX || '?' });
        const prefix = prefixData.prefix || process.env.PREFIX || '?';

        const embed = new EmbedBuilder()
            .setTitle('<a:Booster3:1562334094891679835> Boost Commands (Prefix)')
            .setColor('#11e1f0')
            .setDescription(`These commands are available via prefix (e.g. \`${prefix}setboost\`, \`${prefix}boostcount\`):\n\n` +
                `\`${prefix}setboost\` - Configure boost announcements\n` +
                `\`${prefix}unsetboost\` - Disable boost announcements\n` +
                `\`${prefix}boosterlist\` - View all active server boosters\n` +
                `\`${prefix}boostcount\` - View total boost count and level\n` +
                `\`${prefix}boostrole\` - Give boosters a custom role\n` +
                `\`${prefix}boostdm\` - Configure an automated DM for new boosters\n` +
                `\`${prefix}boostautoname\` - Add a symbol to booster nicknames`
            );

        return interaction.reply({ embeds: [embed] });
    }
};
