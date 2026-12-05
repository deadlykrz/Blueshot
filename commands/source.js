const { SlashCommandBuilder, ActionRowBuilder, StringSelectMenuBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, ButtonBuilder, ButtonStyle } = require("discord.js");

module.exports = {
    data: new SlashCommandBuilder()
        .setName("source")
        .setDescription("Set your preferred search source for playing music"),

    async execute(interaction) {
        const userId = interaction.user ? interaction.user.id : interaction.author?.id;
        const Premium = require('../utils/premium');
        
        const isGuildPremium = Premium.isPremiumGuild(interaction.guildId);
        const isGuildOwner = userId === interaction.guild.ownerId;
        
        let currentSource = 'ytsearch';
        if (isGuildPremium && isGuildOwner) {
            currentSource = interaction.client.db.get('guild_sources', interaction.guildId, 'ytsearch');
        } else {
            currentSource = interaction.client.db.get('user_sources', userId, 'ytsearch');
        }

        const row = new ActionRowBuilder()
            .addComponents(
                new StringSelectMenuBuilder()
                    .setCustomId('select_source')
                    .setPlaceholder('Select a music source...')
                    .addOptions([
                        {
                            label: 'YouTube',
                            description: 'Direct YouTube search (Default)',
                            value: 'ytsearch',
                            emoji: '<:youtube:1562334001413234738>',
                            default: currentSource === 'ytsearch'
                        },
                        {
                            label: 'YouTube Music',
                            description: 'YouTube Music search',
                            value: 'ytmsearch',
                            emoji: '<:YoutubeMusic:1562334004529602562>',
                            default: currentSource === 'ytmsearch'
                        },
                        {
                            label: 'SoundCloud',
                            description: 'SoundCloud search',
                            value: 'scsearch',
                            emoji: '<:soundcloud:1562334008191230012>',
                            default: currentSource === 'scsearch'
                        },
                        {
                            label: 'Spotify',
                            description: 'Spotify metadata search',
                            value: 'spotify',
                            emoji: '<:spotify:1562334012012236980>',
                            default: currentSource === 'spotify'
                        }
                    ])
            );

        const msg = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### MUSIC SOURCE\nPlease select your Preferred Source.`)
            )
            .addActionRowComponents(row);

        const payloadJSON = msg.toJSON ? msg.toJSON() : msg;

        // Send just the container as it now contains the action row
        let replyMsg;
        try {
            replyMsg = await interaction.reply({
                components: [payloadJSON],
                flags: MessageFlags.IsComponentsV2,
                fetchReply: true
            });
        } catch (e) {
            replyMsg = await interaction.reply({
                components: [payloadJSON],
                flags: MessageFlags.IsComponentsV2,
                fetchReply: true
            });
        }

        // Create collector to handle the selection
        if (!replyMsg || !replyMsg.createMessageComponentCollector) return;

        const collector = replyMsg.createMessageComponentCollector({
            filter: i => i.user.id === userId,
            time: 60000
        });

        collector.on('collect', async i => {
            if (i.customId === 'select_source') {
                const platform = i.values[0];

                const Premium = require('../utils/premium');
                const isGuildPremium = Premium.isPremiumGuild(i.guildId);
                const isGuildOwner = i.user.id === i.guild.ownerId;
                const isUserPremium = Premium.isPremiumUser(i.user.id);
                const isOwner = i.client.db.isDeveloper ? i.client.db.isDeveloper(i.user.id) : (i.user.id === process.env.OWNER_ID);

                if (isGuildPremium && !isGuildOwner && !isUserPremium && !isOwner) {
                    const blockMsg = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### Server Locked\nThis server has Premium Subscription. Only the Server Owner or users with a Personal Premium Subscription can configure the music source.`)
                    );
                    return i.reply({ components: [blockMsg], flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2 }).catch(() => { });
                }

                if (platform !== 'ytsearch') {
                    if (!isGuildPremium && !isUserPremium && !isOwner) {
                        const premiumMsg = new ContainerBuilder()
                            .addTextDisplayComponents(
                                new TextDisplayBuilder().setContent(`### <a:premium:1562333991015813142> Premium Feature`),
                                new TextDisplayBuilder().setContent(`Selecting platforms other than YouTube (like Spotify or SoundCloud) is a **Premium Only** feature.\n\nEnjoy high-quality audio fetching and direct platform searches by upgrading to Premium.`)
                            );

                        const rowPrem = new ActionRowBuilder().addComponents(
                            new ButtonBuilder().setLabel('Get Premium').setStyle(ButtonStyle.Link).setURL('https://discord.gg/3HYkqmuVth'),
                            new ButtonBuilder().setLabel('Premium Status').setCustomId('premium_status_check').setStyle(ButtonStyle.Secondary)
                        );

                        return i.reply({
                            components: [premiumMsg, rowPrem],
                            flags: MessageFlags.Ephemeral | MessageFlags.IsComponentsV2
                        }).catch(() => { });
                    }
                }

                if (isGuildPremium && isGuildOwner) {
                    i.client.db.set('guild_sources', i.guildId, platform);
                } else {
                    i.client.db.set('user_sources', i.user.id, platform);
                }

                const player = i.client.poru.players.get(i.guildId);
                if (player) {
                    player.data = player.data || {};
                    player.data.activeSource = platform;
                }

                let platformName = platform;
                if (platform === 'ytsearch') platformName = 'YouTube';
                else if (platform === 'ytmsearch') platformName = 'YouTube Music';
                else if (platform === 'scsearch') platformName = 'SoundCloud';
                else if (platform === 'spotify') platformName = 'Spotify';

                const success = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Successfully set your preferred search source to ${platformName}.**`)
                );

                await i.update({ components: [success.toJSON ? success.toJSON() : success] }).catch(() => { });
            }
        });

        collector.on('end', () => {
            try {
                // Remove the dropdown after timeout
                const timeoutMsg = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### MUSIC SOURCE\nSelection timed out.`)
                );
                interaction.editReply({ components: [timeoutMsg.toJSON ? timeoutMsg.toJSON() : timeoutMsg] }).catch(() => { });
            } catch (e) { }
        });
    }
};
