const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags, ActionRowBuilder, ButtonBuilder, ButtonStyle, MediaGalleryBuilder, MediaGalleryItemBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('steal')
        .setDescription('Steal an emoji or sticker from a message or reply')
        .addStringOption(opt => opt.setName('emoji').setDescription('The emoji to steal (paste it here)').setRequired(false))
        .addStringOption(opt => opt.setName('name').setDescription('New name for the asset').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuildExpressions),

    async execute(interaction) {
        let assetUrl = null;
        let assetName = interaction.options.getString('name');
        let assetId = null;
        let isAnimated = false;
        let sourceType = null; // 'emoji' or 'sticker'

        // 1. Check for Slash Option
        const input = interaction.options.getString('emoji');
        if (input) {
            const emojiRegex = /<(a?):([a-zA-Z0-9_]+):([0-9]+)>/;
            const match = input.match(emojiRegex);
            if (match) {
                isAnimated = match[1] === 'a';
                assetName = assetName || match[2];
                assetId = match[3];
                assetUrl = `https://cdn.discordapp.com/emojis/${assetId}.${isAnimated ? 'gif' : 'png'}`;
                sourceType = 'emoji';
            }
        }

        // 2. Check for Reply (Mock Interaction or Real)
        if (!assetUrl) {
            const message = interaction.originalMessage || interaction;
            const refId = message.reference?.messageId || message.messageReference?.messageId;

            if (refId) {
                const replyMsg = await interaction.channel.messages.fetch(refId).catch(() => null);
                if (replyMsg) {
                    if (replyMsg.stickers.size > 0) {
                        const s = replyMsg.stickers.first();
                        assetUrl = s.url;
                        assetName = assetName || s.name;
                        assetId = s.id;
                        sourceType = 'sticker';
                    } else {
                        const emojiRegex = /<(a?):([a-zA-Z0-9_]+):([0-9]+)>/;
                        const match = replyMsg.content.match(emojiRegex);
                        if (match) {
                            isAnimated = match[1] === 'a';
                            assetName = assetName || match[2];
                            assetId = match[3];
                            assetUrl = `https://cdn.discordapp.com/emojis/${assetId}.${isAnimated ? 'gif' : 'png'}`;
                            sourceType = 'emoji';
                        }
                    }
                }
            }
        }

        if (!assetUrl) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **No Asset Found:** Please provide an emoji string or reply to a message containing an emoji or sticker.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // 3. Show Interactive Menu
        const container = new ContainerBuilder()
            .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## Steal`))
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(assetUrl)))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**Current Asset:** \`${assetName}\``)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId(`steal_add_emoji_${assetId}_${isAnimated ? 'a' : 's'}_${assetName.slice(0, 32)}`)
                .setLabel('Emoji')
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId(`steal_add_sticker_${assetId}_${assetName.slice(0, 32)}`)
                .setLabel('Sticker')
                .setStyle(ButtonStyle.Secondary)
        );

        return interaction.reply({ components: [container, row], flags: MessageFlags.IsComponentsV2 });
    },
};
