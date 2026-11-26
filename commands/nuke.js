const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ComponentType
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('nuke')
        .setDescription('Nukes the current channel (recreates it)')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> I do not have permission to manage channels.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const isInteraction = interaction.options ? true : false;

        const confirmContainer = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:moderation:1562334106153386105> Confirm Channel Nuke`))
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`Are you sure you want to nuke this channel?\nThis action **cannot be undone** and will wipe all messages.`)
            )
            .addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('confirm_nuke').setLabel('Yes').setStyle(ButtonStyle.Danger).setEmoji('1562333941804040233'),
                    new ButtonBuilder().setCustomId('cancel_nuke').setLabel('Cancel').setStyle(ButtonStyle.Secondary).setEmoji('1562333934954610749')
                )
            );

        const replyOptions = { components: [confirmContainer], flags: MessageFlags.IsComponentsV2 };
        const response = isInteraction ? await interaction.reply({ ...replyOptions, fetchReply: true }) : await interaction.reply(replyOptions);

        const filter = i => i.user.id === (isInteraction ? interaction.user.id : interaction.author.id);

        try {
            const confirmation = await response.awaitMessageComponent({ filter, time: 15000, componentType: ComponentType.Button });

            if (confirmation.customId === 'confirm_nuke') {
                const channel = isInteraction ? interaction.channel : interaction.channel;
                const position = channel.position;

                const newChannel = await channel.clone({
                    reason: `Nuked by ${confirmation.user.tag}`
                });

                await newChannel.setPosition(position);
                await channel.delete(`Nuked by ${confirmation.user.tag}`);

                const successContainer = new ContainerBuilder()
                    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## <:moderation:1562334106153386105> Moderation: Channel Nuked`))
                    .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`This channel has been successfully recreated.`),
                        new TextDisplayBuilder().setContent(`**Nuked By:** <@${confirmation.user.id}>`)
                    );

                await newChannel.send({ components: [successContainer], flags: MessageFlags.IsComponentsV2 });
            } else {
                const cancelContainer = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> Channel nuke cancelled.`));
                await confirmation.update({ components: [cancelContainer], flags: MessageFlags.IsComponentsV2 });
            }
        } catch (e) {
            const timeoutContainer = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> Action timed out. Channel was not nuked.`));
            await (isInteraction ? interaction.editReply({ components: [timeoutContainer], flags: MessageFlags.IsComponentsV2 }) : response.edit({ components: [timeoutContainer], flags: MessageFlags.IsComponentsV2 }));
        }
    },
};
