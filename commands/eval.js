const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('eval')
        .setDescription('Evaluate JavaScript code (Bot Owner Only).')
        .addStringOption(opt => opt.setName('code').setDescription('The code to evaluate').setRequired(true)),

    async execute(interaction) {
        const db = require('../utils/database');
        if (!db.isDeveloper(interaction.user.id)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> This command is restricted to the **Bot Developer**.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const code = interaction.options.getString('code');
        try {
            let evaled = eval(code);
            if (typeof evaled !== 'string') evaled = require('util').inspect(evaled);

            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> Evaluation Success`),
                new TextDisplayBuilder().setContent(`\`\`\`js\n${evaled.slice(0, 1900)}\n\`\`\``)
            );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } catch (err) {
            const errorCon = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> Evaluation Error`),
                new TextDisplayBuilder().setContent(`\`\`\`js\n${err}\n\`\`\``)
            );
            return interaction.reply({ components: [errorCon], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
