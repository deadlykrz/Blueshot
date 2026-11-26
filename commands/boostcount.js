const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boostcount')
        .setDescription('View the server boost count and level'),

    async execute(interaction) {
        const guild = interaction.guild;
        const count = guild.premiumSubscriptionCount || 0;
        const tier = guild.premiumTier;
        
        let nextTierStr = 'MAX LEVEL';
        if (tier === 0) nextTierStr = `${2 - count} boosts to Level 1`;
        if (tier === 1) nextTierStr = `${7 - count} boosts to Level 2`;
        if (tier === 2) nextTierStr = `${14 - count} boosts to Level 3`;

        const con = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <:moderation:1562334106153386105> Server Boost Stats`),
            new TextDisplayBuilder().setContent(`**Current Level:** ${tier}\n**Total Boosts:** ${count}\n**Next Level:** ${nextTierStr}`)
        );

        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
