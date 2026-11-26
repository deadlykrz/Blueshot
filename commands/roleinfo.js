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
        .setName('roleinfo')
        .setDescription('Shows detailed information about a role')
        .addRoleOption(opt => opt.setName('role').setDescription('The role to check').setRequired(true)),

    async execute(interaction) {
        const role = interaction.options.getRole('role');

        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:Zeta_roles:1562334112860348446> Role Information: ${role.name}`),
                new TextDisplayBuilder().setContent(
                    `**ID:** \`${role.id}\`\n` +
                    `**Color:** \`${role.hexColor}\`\n` +
                    `**Mentionable:** \`${role.mentionable ? 'Yes' : 'No'}\`\n` +
                    `**Hoisted:** \`${role.hoist ? 'Yes' : 'No'}\`\n` +
                    `**Position:** \`${role.position}\`\n` +
                    `**Permissions:** \`${role.permissions.toArray().length} total\``
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

        await interaction.reply({ 
            components: [con, buildFooterButtons(interaction.client)], 
            flags: MessageFlags.IsComponentsV2 
        });
    },
};
