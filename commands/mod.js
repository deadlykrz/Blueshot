const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('mod')
        .setDescription('Moderation Commands')
        .addSubcommand(sub => sub.setName('help').setDescription('Show all moderation prefix commands')),

    async execute(interaction) {
        const db = require('../utils/database');
        const prefixData = db.get('prefixes', interaction.guild?.id || 'global', { prefix: process.env.PREFIX || '?' });
        const prefix = prefixData.prefix || process.env.PREFIX || '?';

        const embed = new EmbedBuilder()
            .setTitle('<:moderation:1562334106153386105> Moderation Commands (Prefix)')
            .setColor('#2b2d31')
            .setDescription(`These commands are available via prefix (e.g. \`${prefix}ban\`, \`${prefix}kick\`):\n\n` +
                `\`${prefix}ban\` - Bans a member\n` +
                `\`${prefix}softban\` - Bans and immediately unbans to clear messages\n` +
                `\`${prefix}unban\` - Unbans a member\n` +
                `\`${prefix}unbanall\` - Unbans all banned users\n` +
                `\`${prefix}chatban\` - Restricts a user from chatting\n` +
                `\`${prefix}chatunban\` - Removes chat restriction\n` +
                `\`${prefix}kick\` - Kicks a member\n` +
                `\`${prefix}timeout\` - Times out a member\n` +
                `\`${prefix}untimeout\` - Removes timeout from a member`
            );

        return interaction.reply({ embeds: [embed] });
    }
};
