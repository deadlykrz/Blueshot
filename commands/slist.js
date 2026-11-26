const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, SeparatorBuilder, SeparatorSpacingSize } = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("slist")
        .setDescription("View a list of all servers the bot is in, ordered by member count (Developer Only)"),

    async execute(interaction) {
        const db = require('../utils/database');
        if (!db.isAdminOrHigher(interaction.user.id)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Access Denied.** Only Bot Admins or Developers can use this command.'));
            return interaction.reply({ components: [err], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        let guilds = [];
        if (interaction.client.shard) {
            const results = await interaction.client.shard.broadcastEval(c => 
                c.guilds.cache.map(g => ({ id: g.id, name: g.name, memberCount: g.memberCount }))
            );
            guilds = results.flat();
        } else {
            guilds = interaction.client.guilds.cache.map(g => ({ id: g.id, name: g.name, memberCount: g.memberCount }));
        }

        guilds.sort((a, b) => b.memberCount - a.memberCount);

        const payload = this.generatePage(guilds, 1);
        
        // Save guilds list in cache for pagination
        if (!interaction.client.slistCache) interaction.client.slistCache = new Map();
        interaction.client.slistCache.set(interaction.user.id, guilds);
        setTimeout(() => { if (interaction.client.slistCache) interaction.client.slistCache.delete(interaction.user.id); }, 5 * 60 * 1000);
        
        return interaction.editReply(payload);
    },

    generatePage(guilds, page) {
        const itemsPerPage = 10;
        const totalPages = Math.ceil(guilds.length / itemsPerPage) || 1;
        const currentPage = Math.min(Math.max(page, 1), totalPages);
        
        const start = (currentPage - 1) * itemsPerPage;
        const end = start + itemsPerPage;
        const currentGuilds = guilds.slice(start, end);

        const displayItems = currentGuilds.map((g, i) => `> **${start + i + 1}.** ${g.name}\n> -# Members: \`${g.memberCount}\` | ID: \`${g.id}\``).join('\n\n');

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### 🌐 Server List - Total: ${guilds.length}`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(displayItems || '> No servers found.')
            );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`slist_prev_${currentPage}`).setLabel('Previous').setStyle(ButtonStyle.Secondary).setDisabled(currentPage === 1),
            new ButtonBuilder().setCustomId(`slist_page`).setLabel(`Page ${currentPage}/${totalPages}`).setStyle(ButtonStyle.Secondary).setDisabled(true),
            new ButtonBuilder().setCustomId(`slist_next_${currentPage}`).setLabel('Next').setStyle(ButtonStyle.Secondary).setDisabled(currentPage === totalPages)
        );

        return { components: [container, row], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral };
    }
};
