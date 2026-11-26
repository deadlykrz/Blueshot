const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roleall')
        .setDescription('Assign a role to all members in the server.')
        .addRoleOption(opt => opt.setName('role').setDescription('The role to give to everyone').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    async execute(interaction) {
        const role = interaction.options.getRole('role');

        if (role.position >= interaction.guild.members.me.roles.highest.position) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Hierarchy Error:** I cannot manage this role as it is higher than or equal to my highest role.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const waitMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:loader:1562334042517544980> **Processing...**\nAdding <@&${role.id}> to all members. This may take a while depending on server size.`));
        await interaction.reply({ components: [waitMsg], flags: MessageFlags.IsComponentsV2 });

        const members = await interaction.guild.members.fetch();
        let count = 0;
        for (const member of members.values()) {
            if (!member.roles.cache.has(role.id)) {
                await member.roles.add(role).catch(() => { });
                count++;
            }
        }

        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Bulk Role Complete**\nAdded <@&${role.id}> to **${count}** members.`));
        return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    },
};
