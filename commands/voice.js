const { SlashCommandBuilder, EmbedBuilder } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('voice')
        .setDescription('Voice Channel Moderation Commands')
        .addSubcommand(sub => sub.setName('help').setDescription('Show all voice channel prefix commands')),

    async execute(interaction) {
        const db = require('../utils/database');
        const prefixData = db.get('prefixes', interaction.guild?.id || 'global', { prefix: process.env.PREFIX || '?' });
        const prefix = prefixData.prefix || process.env.PREFIX || '?';

        const embed = new EmbedBuilder()
            .setTitle('<:Voice:1562334123673133088> Voice Channel Commands (Prefix)')
            .setColor('#2b2d31')
            .setDescription(`These commands are available via prefix (e.g. \`${prefix}vckick\`, \`${prefix}vcmute\`):\n\n` +
                `\`${prefix}vcdeafen\` - Deafens a member in VC\n` +
                `\`${prefix}vcundeafen\` - Undeafens a member\n` +
                `\`${prefix}vcmute\` - Mutes a member in VC\n` +
                `\`${prefix}vcunmute\` - Unmutes a member\n` +
                `\`${prefix}vckick\` - Kicks a member from VC\n` +
                `\`${prefix}vclock\` - Locks the VC\n` +
                `\`${prefix}vcunlock\` - Unlocks the VC\n` +
                `\`${prefix}vcmove\` - Moves a member to another VC`
            );

        return interaction.reply({ embeds: [embed] });
    }
};
