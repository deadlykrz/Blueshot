const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
const db = require('../utils/database');
const InviteTracker = require('../utils/inviteTracker');

module.exports = {
    category: 'Invite',
    aliases: ['lb'],
    data: new SlashCommandBuilder()
        .setName('leaderboard')
        .setDescription('View server invite leaderboard'),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;
        const { ButtonBuilder, ButtonStyle, ActionRowBuilder } = require('discord.js');

        const allKeys = db.getAllKeysForModule('invites');
        const guildInvites = allKeys
            .filter(key => key.startsWith(`${guild.id}.`))
            .map(key => {
                const userId = key.split('.')[1];
                const stats = db.get('invites', key);
                const total = stats.total + (stats.bonus || 0) - (stats.fake || 0) - (stats.leave || 0);
                return { userId, total, stats };
            })
            .sort((a, b) => b.total - a.total);

        if (guildInvites.length === 0) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** No invite data found for this server.`));
            return isInteraction ? message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }

        const pageSize = 10;
        const totalPages = Math.ceil(guildInvites.length / pageSize);
        let currentPage = 0;

        const buildPage = (page, disabled = false) => {
            const start = page * pageSize;
            const end = start + pageSize;
            const pageItems = guildInvites.slice(start, end);

            const lbList = pageItems.map((u, i) => {
                const rank = start + i + 1;
                return `**#${rank}** <@${u.userId}> • **${u.total.toLocaleString()}** Invites (**${u.stats.total}** Joins, **${u.stats.leave}** Leaves, **${u.stats.fake}** Fakes, **${u.stats.rejoin || 0}** Rejoins)`;
            }).join('\n');

            const container = new ContainerBuilder()
                .setAccentColor(0xFFFFFF)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## Invites Leaderboard`),
                    new TextDisplayBuilder().setContent(`The invites are being updated in real-time!`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(lbList),
                    new TextDisplayBuilder().setContent(`-# Page ${page + 1}/${totalPages}`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('lb_first').setEmoji('⏪').setStyle(ButtonStyle.Secondary).setDisabled(disabled || page === 0),
                        new ButtonBuilder().setCustomId('lb_back').setEmoji('◀️').setStyle(ButtonStyle.Secondary).setDisabled(disabled || page === 0),
                        new ButtonBuilder().setCustomId('lb_stop').setEmoji('⏹️').setStyle(ButtonStyle.Danger).setDisabled(disabled),
                        new ButtonBuilder().setCustomId('lb_next').setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(disabled || page === totalPages - 1),
                        new ButtonBuilder().setCustomId('lb_last').setEmoji('⏩').setStyle(ButtonStyle.Secondary).setDisabled(disabled || page === totalPages - 1)
                    )
                );

            return { components: [container], flags: MessageFlags.IsComponentsV2 };
        };

        const response = await (isInteraction ? message.reply(buildPage(currentPage)) : message.reply(buildPage(currentPage)));
        const collector = response.createMessageComponentCollector({ time: 60000 });

        collector.on('collect', async i => {
            if (i.user.id !== (isInteraction ? message.user.id : message.author.id)) {
                return i.reply({ content: "This menu is not for you.", ephemeral: true });
            }

            if (i.customId === 'lb_stop') {
                collector.stop();
                return;
            }

            if (i.customId === 'lb_first') currentPage = 0;
            if (i.customId === 'lb_back') currentPage--;
            if (i.customId === 'lb_next') currentPage++;
            if (i.customId === 'lb_last') currentPage = totalPages - 1;

            await i.update(buildPage(currentPage));
        });

        collector.on('end', () => {
            response.edit(buildPage(currentPage, true)).catch(() => {});
        });
    }
};
