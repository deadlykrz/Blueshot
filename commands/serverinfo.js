const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    ThumbnailBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    SectionBuilder,
    ChannelType
} = require('discord.js');
const { buildFooterButtons } = require('../utils/helpUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('serverinfo')
        .setDescription('Displays information about the server'),

    async execute(interaction) {
        const { guild } = interaction;

        // Fetch necessary data
        const owner = await guild.fetchOwner().catch(() => null);
        const bans = await guild.bans.fetch().catch(() => null);

        // Channel counts
        const channels = guild.channels.cache;
        const textChannels = channels.filter(c => c.type === ChannelType.GuildText).size;
        const voiceChannels = channels.filter(c => c.type === ChannelType.GuildVoice).size;
        const categories = channels.filter(c => c.type === ChannelType.GuildCategory).size;
        const announcements = channels.filter(c => c.type === ChannelType.GuildAnnouncement).size;
        const forums = channels.filter(c => c.type === ChannelType.GuildForum).size;

        // Member counts (accurate fetch)
        const members = await guild.members.fetch();
        const totalMembers = guild.memberCount;
        const bots = members.filter(m => m.user.bot).size;
        const humans = totalMembers - bots;

        // Emojis
        const emojis = guild.emojis.cache;
        const regularEmojis = emojis.filter(e => !e.animated).size;
        const animatedEmojis = emojis.filter(e => e.animated).size;

        // Verification Level mapping
        const verificationLevels = {
            0: 'None',
            1: 'Low',
            2: 'Medium',
            3: 'High',
            4: 'Very High'
        };

        // Premium Tier mapping
        const premiumTiers = {
            0: 'Level 0',
            1: 'Level 1',
            2: 'Level 2',
            3: 'Level 3'
        };

        // Roles
        const roles = guild.roles.cache.sort((a, b) => b.position - a.position).map(r => r.toString());
        const roleCount = roles.length;
        const roleDisplay = roleCount > 10 ? roles.slice(0, 10).join(' ') + ` \`+${roleCount - 10} more..\`` : roles.join(' ');

        const container = new ContainerBuilder();

        // Header Section with Thumbnail (Always use SectionBuilder with fallback URL)
        const iconURL = guild.iconURL({ size: 1024 }) || 'https://cdn.discordapp.com/embed/avatars/0.png';
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`\`${guild.name}\`'s Info`)
        );

        container.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

        // About Section
        const aboutSection = new SectionBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `<a:doty:1562333961135325288> **__About__**\n` +
                    `> **Name :** ${guild.name}\n` +
                    `> **ID :** ${guild.id}\n` +
                    `> **Owner :** ${owner ? `<@${owner.id}>` : 'Unknown'}\n` +
                    `> **Created :** <t:${Math.floor(guild.createdTimestamp / 1000)}:R>\n` +
                    `> **Members :** ${totalMembers.toLocaleString()}\n` +
                    `> **Bans :** ${bans ? bans.size : 'No Permission'}`
                )
            )
            .setThumbnailAccessory(new ThumbnailBuilder().setURL(iconURL));

        container.addSectionComponents(aboutSection);

        // Server Information Section
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `<a:doty:1562333961135325288> **__Server Information__**\n` +
                `> **Verification :** ${verificationLevels[guild.verificationLevel]}\n` +
                `> **AFK Channel :** ${guild.afkChannel ? guild.afkChannel.name : 'None'}\n` +
                `> **AFK Timeout :** ${guild.afkTimeout / 60} mins\n` +
                `> **System Channel :** ${guild.systemChannel ? guild.systemChannel.name : 'None'}\n` +
                `> **Boost Bar :** ${guild.premiumProgressBarEnabled ? 'Enabled' : 'Disabled'}`
            )
        );

        // Channels Section
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `<a:doty:1562333961135325288> **__Channels__**\n` +
                `> **Total :** ${channels.size} | **Text :** ${textChannels} | **Voice :** ${voiceChannels}\n` +
                `> **Categories :** ${categories} | **Announcements :** ${announcements} | **Forums :** ${forums}`
            )
        );

        // Members Section
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `<a:doty:1562333961135325288> **__Members__**\n` +
                `> **Humans :** ${humans} | **Bots :** ${bots} | **Total :** ${totalMembers}`
            )
        );

        // Emojis Section
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `<a:doty:1562333961135325288>**__Emojis__**\n` +
                `> **Regular :** ${regularEmojis} | **Animated :** ${animatedEmojis} | **Total :** ${emojis.size}`
            )
        );

        // Boosts Section
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `<a:doty:1562333961135325288> **__Boosts__**\n` +
                `> **Tier :** ${premiumTiers[guild.premiumTier]}\n` +
                `> **Count :** ${guild.premiumSubscriptionCount || 0} `
            )
        );

        // Roles Section
        container.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `<a:doty:1562333961135325288> **__Roles [${roleCount}]__**\n` +
                `> ${roleDisplay}`
            )
        );

        await interaction.reply({
            components: [container, buildFooterButtons(interaction.client)],
            flags: MessageFlags.IsComponentsV2,
        });
    },
};
