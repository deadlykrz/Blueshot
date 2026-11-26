const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('stealall')
        .setDescription('Steal all emojis from another server (via message)')
        .addStringOption(opt => opt.setName('message').setDescription('A message containing multiple emojis').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuildExpressions),

    async execute(interaction) {
        const input = interaction.options.getString('message');
        const emojiRegex = /<(a?):([a-zA-Z0-9_]+):([0-9]+)>/g;
        const matches = [...input.matchAll(emojiRegex)];

        if (matches.length === 0) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **No Emojis Found:** Please provide a message with custom emojis.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const waitMsg = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<a:loader:1562334042517544980> **Processing:** Stealing **${matches.length}** emojis...`));
        await interaction.reply({ components: [waitMsg], flags: MessageFlags.IsComponentsV2 });

        let count = 0;
        for (const match of matches) {
            const animated = match[1] === 'a';
            const name = match[2];
            const id = match[3];
            const url = `https://cdn.discordapp.com/emojis/${id}.${animated ? 'gif' : 'png'}`;

            try {
                await interaction.guild.emojis.create({ attachment: url, name });
                count++;
            } catch (err) {
                // Skip if failed
            }
        }

        const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Success:** Added **${count}** emojis to the server.`));
        return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    },
};
