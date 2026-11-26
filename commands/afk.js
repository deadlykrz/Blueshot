const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('afk')
        .setDescription('Set an interactive AFK status')
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('The reason for being AFK')
                .setRequired(false)
        ),

    async execute(interaction) {
        const reason = interaction.options.getString('reason') || "I'm AFK :)";
        const reasonSafe = Buffer.from(reason).toString('base64');

        const btn1 = new ButtonBuilder()
            .setCustomId(`afk_type_global_${reasonSafe}`)
            .setLabel('Global AFK')
            .setStyle(ButtonStyle.Secondary);

        const btn2 = new ButtonBuilder()
            .setCustomId(`afk_type_server_${reasonSafe}`)
            .setLabel('Server AFK')
            .setStyle(ButtonStyle.Secondary);

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## Are you going AFK?`),
                new TextDisplayBuilder().setContent(`**<:Arrow:1562334134427328512> Choose your AFK status type:**`)
            )
            .addActionRowComponents(new ActionRowBuilder().addComponents(btn1, btn2));

        await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
    },
};
