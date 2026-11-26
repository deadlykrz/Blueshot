const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('membercount')
        .setDescription('View total user/bot statistics'),

    async execute(interaction) {
        const guild = interaction.guild;
        const members = await guild.members.fetch();
        
        const total = guild.memberCount;
        const bots = members.filter(m => m.user.bot).size;
        const humans = total - bots;

        const { SectionBuilder, ThumbnailBuilder } = require('discord.js');

        const con = new ContainerBuilder()
            .addSectionComponents(
                new SectionBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### <:info:1562333958090399816> Member Statistics`),
                        new TextDisplayBuilder().setContent(`> **Total Members:** \`${total}\`\n> **Humans:** \`${humans}\`\n> **Bots:** \`${bots}\``),
                        new TextDisplayBuilder().setContent(`-# Server: **${guild.name}**`)
                    )
                    .setThumbnailAccessory(new ThumbnailBuilder().setURL(guild.iconURL({ extension: 'png', size: 1024 }) || interaction.client.user.displayAvatarURL({ extension: 'png' })))
            );

        return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
    },
};
