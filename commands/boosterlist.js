const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boosterlist')
        .setDescription('List all server boosters'),

    async execute(interaction) {
        const guild = interaction.guild;
        const boosters = guild.members.cache.filter(m => m.premiumSince);

        if (boosters.size === 0) {
            const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <a:Booster3:1562334094891679835> No Boosters Found\nThis server currently has no boosters.`));
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        const list = boosters.map(m => `> <@${m.id}> - <t:${Math.floor(m.premiumSinceTimestamp / 1000)}:R>`).join('\n');
        
        const con = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <a:Booster3:1562334094891679835> Server Boosters (${boosters.size})`),
            new TextDisplayBuilder().setContent(list)
        );

        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
