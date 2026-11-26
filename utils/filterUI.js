const {
    ContainerBuilder,
    TextDisplayBuilder,
    ButtonBuilder,
    ButtonStyle,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
} = require('discord.js');

/**
 * Builds a filter selection container
 */
function buildFilterContainer() {
    const filterEmojis = require('./filterEmojis');
    
    const filterOptions = [
        { label: 'Reset Filters', value: 'filter_reset', description: 'Clear all active music filters', emoji: filterEmojis.reset },
        { label: 'Bassboost', value: 'filter_bassboost', description: 'Enhance the bass', emoji: filterEmojis.bassboost },
        { label: 'Nightcore', value: 'filter_nightcore', description: 'Faster and higher pitch', emoji: filterEmojis.nightcore },
        { label: 'Vaporwave', value: 'filter_vaporwave', description: 'Slow and chilled vibe', emoji: filterEmojis.vaporwave },
        { label: '8D Audio', value: 'filter_8d', description: 'Immersive rotating sound', emoji: filterEmojis['8d'] },
        { label: 'Soft', value: 'filter_soft', description: 'Gentle and smooth audio', emoji: filterEmojis.soft },
        { label: 'Pop', value: 'filter_pop', description: 'Optimized for pop music', emoji: filterEmojis.pop }
    ];

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('music_filter_select')
        .setPlaceholder('Select an audio filter to apply...')
        .addOptions(filterOptions);

    const backButton = new ButtonBuilder()
        .setCustomId('music_filter_back')
        .setLabel('Back to Player')
        .setStyle(ButtonStyle.Secondary)
        .setEmoji('⬅️');

    return new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent('### <a:filter:1562334199057485844> Audio Filters'),
            new TextDisplayBuilder().setContent('Enhance your listening experience by selecting a filter below.\n*Note: It may take a moment to apply.*')
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(new ActionRowBuilder().addComponents(selectMenu))
        .addActionRowComponents(new ActionRowBuilder().addComponents(backButton));
}

module.exports = { buildFilterContainer };
