const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('channel')
        .setDescription('Channel & Voice Moderation Commands')
        .addSubcommand(sub => sub.setName('help').setDescription('Show all channel & VC prefix commands')),

    async execute(interaction) {
        const db = require('../utils/database');
        const prefixData = db.get('prefixes', interaction.guild?.id || 'global', { prefix: process.env.PREFIX || '?' });
        const prefix = prefixData.prefix || process.env.PREFIX || '?';

        const embed = new EmbedBuilder()
            .setTitle('<:moderation:1562334106153386105> Channel Commands (Prefix)')
            .setColor('#2b2d31')
            .setDescription(`These commands are available via prefix (e.g. \`${prefix}hide\`, \`${prefix}lock\`):\n\n` +
                `\`${prefix}hide\` - Hides the current channel\n` +
                `\`${prefix}hideall\` - Hides all channels\n` +
                `\`${prefix}unhide\` - Unhides the current channel\n` +
                `\`${prefix}unhideall\` - Unhides all channels\n` +
                `\`${prefix}lock\` - Locks the current channel\n` +
                `\`${prefix}lockall\` - Locks all channels\n` +
                `\`${prefix}unlock\` - Unlocks the current channel\n` +
                `\`${prefix}unlockall\` - Unlocks all channels`
            );

        return interaction.reply({ embeds: [embed] });
    }
};
