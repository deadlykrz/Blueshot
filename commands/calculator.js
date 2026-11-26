const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const { buildFooterButtons } = require('../utils/helpUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('calculator')
        .setDescription('Calculate a mathematical expression')
        .addStringOption(opt => opt.setName('expression').setDescription('The math expression to calculate').setRequired(true)),

    async execute(interaction) {
        const expr = interaction.options.getString('expression');
        
        try {
            // Very basic sanitation and eval (Careful with eval in production, usually math libraries are better)
            const result = eval(expr.replace(/[^-()\d/*+.]/g, ''));
            
            const con = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 🖩 Calculator`),
                    new TextDisplayBuilder().setContent(`**Expression:** \`${expr}\`\n**Result:** \`${result}\``)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

            await interaction.reply({ components: [con, buildFooterButtons(interaction.client)], flags: MessageFlags.IsComponentsV2 });
        } catch (e) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> Invalid expression.`));
            await interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    },
};
