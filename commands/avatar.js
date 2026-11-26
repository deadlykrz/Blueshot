const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('avatar')
        .setDescription('Displays the avatar of a user')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The user to get the avatar of')
                .setRequired(false)
        ),

    async execute(interaction) {
        const user = interaction.options.getUser('target') || interaction.user;
        const member = interaction.guild ? await interaction.guild.members.fetch(user.id).catch(() => null) : null;

        const globalAvatar = user.displayAvatarURL({ forceStatic: false, size: 1024 });
        const hasServerAvatar = member && member.avatar;
        const serverAvatar = hasServerAvatar ? member.displayAvatarURL({ forceStatic: false, size: 1024 }) : null;

        // If they have a server avatar and it's different from global, ask
        if (hasServerAvatar && serverAvatar !== globalAvatar) {
            const container = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### 👤 Select Avatar Type`),
                    new TextDisplayBuilder().setContent(`Which version of **${user.username}**'s avatar would you like to view?`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addActionRowComponents(
                    new ActionRowBuilder().addComponents(
                        new ButtonBuilder()
                            .setCustomId(`show_avatar_global_${user.id}`)
                            .setLabel('Global')
                            .setStyle(ButtonStyle.Secondary),
                        new ButtonBuilder()
                            .setCustomId(`show_avatar_server_${user.id}`)
                            .setLabel('Server')
                            .setStyle(ButtonStyle.Secondary)
                    )
                );

            return interaction.reply({
                components: [container],
                flags: MessageFlags.IsComponentsV2,
            });
        }

        // Default behavior: use displayAvatarURL (which fallback to global)
        const avatarURL = member ? member.displayAvatarURL({ forceStatic: false, size: 1024 }) : globalAvatar;
        const actualExtension = avatarURL.includes('.gif') ? 'GIF' : 'PNG';

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### 👤 **${user.username}**'s Avatar`),
                new TextDisplayBuilder().setContent(`-# Format: **${actualExtension}** · Size: **1024px**`)
            )
            .addMediaGalleryComponents(
                new MediaGalleryBuilder().addItems(
                    new MediaGalleryItemBuilder().setURL(avatarURL)
                )
            )
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Format: **${actualExtension}** · Size: **1024px**`),
                new TextDisplayBuilder().setContent(`-# Requested by <@${interaction.user.id}>`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder()
                        .setLabel('Open in Browser')
                        .setURL(avatarURL)
                        .setStyle(ButtonStyle.Link),
                    new ButtonBuilder()
                        .setCustomId(`save_to_dm_${user.id}_avatar_${hasServerAvatar ? 'server' : 'global'}`)
                        .setLabel('Save to DM')
                        .setStyle(ButtonStyle.Secondary)
                )
            );

        await interaction.reply({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
        });
    },
};
