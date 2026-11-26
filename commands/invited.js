const {
    SlashCommandBuilder,
    MessageFlags,
    ContainerBuilder,
    TextDisplayBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize
} = require('discord.js');
const db = require('../utils/database');

module.exports = {
    category: 'Invite',
    data: new SlashCommandBuilder()
        .setName('invited')
        .setDescription('Displays the list of members invited by a user')
        .addUserOption(opt => opt.setName('target').setDescription('The member to check')),
    async execute(message, args) {
        const isInteraction = message.options ? true : false;
        const guild = message.guild;

        let targetMember = null;
        if (isInteraction) {
            targetMember = message.options.getMember('target') || message.member;
        } else {
            targetMember = message.mentions.members.first() || await guild.members.fetch(args[0]).catch(() => null) || message.member;
        }

        const stats = db.get('invites', `${guild.id}.${targetMember.id}`, { invitedList: [] });
        const invitedList = stats.invitedList || [];

        if (invitedList.length === 0) {
            const empty = new ContainerBuilder()
                .setAccentColor(0xFFFFFF)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## Invited list of ${targetMember.displayName}`),
                    new TextDisplayBuilder().setContent(`*No members invited yet*`)
                );
            return isInteraction ? message.reply({ components: [empty], flags: MessageFlags.IsComponentsV2 }) : message.reply({ components: [empty], flags: MessageFlags.IsComponentsV2 });
        }

        const pageSize = 10;
        const totalPages = Math.ceil(invitedList.length / pageSize);
        let currentPage = 0;

        const buildPage = (page, disabled = false) => {
            const start = page * pageSize;
            const end = start + pageSize;
            const pageItems = invitedList.slice(start, end);

            const listStr = pageItems.map((id, index) => `\`#${start + index + 1}\` • <@${id}>`).join('\n');

            const container = new ContainerBuilder()
                .setAccentColor(0xFFFFFF)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## Invited list of ${targetMember.displayName}`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(listStr),
                    new TextDisplayBuilder().setContent(`-# Page ${page + 1}/${totalPages}`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder().setCustomId('invited_first').setEmoji('⏪').setStyle(ButtonStyle.Secondary).setDisabled(disabled || page === 0),
                        new ButtonBuilder().setCustomId('invited_back').setEmoji('◀️').setStyle(ButtonStyle.Secondary).setDisabled(disabled || page === 0),
                        new ButtonBuilder().setCustomId('invited_stop').setEmoji('⏹️').setStyle(ButtonStyle.Danger).setDisabled(disabled),
                        new ButtonBuilder().setCustomId('invited_next').setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(disabled || page === totalPages - 1),
                        new ButtonBuilder().setCustomId('invited_last').setEmoji('⏩').setStyle(ButtonStyle.Secondary).setDisabled(disabled || page === totalPages - 1)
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

            if (i.customId === 'invited_stop') {
                collector.stop();
                return;
            }

            if (i.customId === 'invited_first') currentPage = 0;
            if (i.customId === 'invited_back') currentPage--;
            if (i.customId === 'invited_next') currentPage++;
            if (i.customId === 'invited_last') currentPage = totalPages - 1;

            await i.update(buildPage(currentPage));
        });

        collector.on('end', () => {
            response.edit(buildPage(currentPage, true)).catch(() => { });
        });
    }
};
