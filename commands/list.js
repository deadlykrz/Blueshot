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
        .setName('list')
        .setDescription('List all members with a specific role')
        .addRoleOption(opt => opt.setName('role').setDescription('The role to list members for').setRequired(true)),

    async execute(interaction) {
        const role = interaction.options.getRole('role');
        const members = role.members;

        if (members.size === 0) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> No members found with the role **${role.name}**.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const memberList = members.map(m => m.user.tag).join(', ');
        const truncated = memberList.length > 2000 ? memberList.slice(0, 1990) + '...' : memberList;

        const con = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:Zeta_roles:1562334112860348446> Members with role: ${role.name} (${members.size})`),
                new TextDisplayBuilder().setContent(truncated)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

        await interaction.reply({ 
            components: [con, buildFooterButtons(interaction.client)], 
            flags: MessageFlags.IsComponentsV2 
        });
    },
};
