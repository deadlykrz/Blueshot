const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nick')
        .setDescription('Manage user nicknames')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames)
        .addSubcommand(sub => sub.setName('set').setDescription('Change a user nickname')
            .addUserOption(opt => opt.setName('target').setDescription('The user to change').setRequired(true))
            .addStringOption(opt => opt.setName('nickname').setDescription('The new nickname').setRequired(true)))
        .addSubcommand(sub => sub.setName('all').setDescription('Change nickname for everyone in the server')
            .addStringOption(opt => opt.setName('nickname').setDescription('The new nickname').setRequired(true)))
        .addSubcommand(sub => sub.setName('reset').setDescription('Reset nickname for everyone in the server')),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guild = interaction.guild;

        if (sub === 'set') {
            const target = interaction.options.getMember('target');
            const nickname = interaction.options.getString('nickname');

            if (!target.manageable) {
                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Hierarchy Error:** I cannot manage this user.'));
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            await target.setNickname(nickname);
            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Nickname Updated:** Set \`${nickname}\` for <@${target.id}>.`));
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'all') {
            const nickname = interaction.options.getString('nickname');
            const waitMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:loader:1562334042517544980> **Processing...** Changing nicknames for all members. This may take a while.`));
            await interaction.reply({ components: [waitMsg], flags: MessageFlags.IsComponentsV2 });

            const members = await guild.members.fetch();
            let count = 0;
            for (const member of members.values()) {
                if (member.manageable) {
                    await member.setNickname(nickname).catch(() => { });
                    count++;
                }
            }

            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Bulk Update Complete:** Changed **${count}** nicknames to \`${nickname}\`.`));
            return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'reset') {
            const waitMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:loader:1562334042517544980> **Processing...** Resetting all nicknames. This may take a while.`));
            await interaction.reply({ components: [waitMsg], flags: MessageFlags.IsComponentsV2 });

            const members = await guild.members.fetch();
            let count = 0;
            for (const member of members.values()) {
                if (member.manageable && member.nickname) {
                    await member.setNickname(null).catch(() => { });
                    count++;
                }
            }

            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Bulk Reset Complete:** Cleared nicknames for **${count}** members.`));
            return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
