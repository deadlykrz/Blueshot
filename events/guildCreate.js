const {
    Events,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    SectionBuilder
} = require('discord.js');
const { updateTopggStats } = require('../utils/topgg');

module.exports = {
    name: Events.GuildCreate,
    async execute(guild) {
        const client = guild.client;
        const { isServerWhitelisted } = require('../utils/serverwhitelist');

        // --- SERVER REQUIREMENT CHECK (100 MEMBERS) ---
        // --- SERVER REQUIREMENT CHECK (50 MEMBERS) ---
        const memberCount = guild.memberCount;
        const isWhitelisted = isServerWhitelisted(guild.id);

        if (memberCount < 1 && !isWhitelisted) {
            const leaveMsg = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <a:Cyan:1562333987836395571> Server Requirement Error`),
                    new TextDisplayBuilder().setContent(
                        `> **Status:** <a:Cyan_Alert:1562334031272607794> Insufficient Member Count\n` +
                        `> **Required:** 1 Members\n` +
                        `> **Current:** \`${memberCount}\` Members\n\n` +
                        `I will leave now. Please add me again once you reach the 1-member threshold. If this is a partner server, contact my developers for a whitelist.`
                    )
                );

            const owner = await guild.fetchOwner().catch(() => null);
            if (owner) await owner.send({ components: [leaveMsg], flags: MessageFlags.IsComponentsV2 }).catch(() => { });

            // Log to Global Auth Log
            const logChannel = client.channels.cache.get('1313437936162144347');
            if (logChannel) {
                const log = new ContainerBuilder()
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## <a:Cyan:1562333987836395571> Automatically Left Server`),
                        new TextDisplayBuilder().setContent(`**Server:** ${guild.name} (\`${guild.id}\`)\n**Reason:** Insufficient members (${memberCount}/1)\n**Status:** Not Whitelisted`)
                    );
                await logChannel.send({ components: [log], flags: MessageFlags.IsComponentsV2 });
            }

            return guild.leave();
        }

        // 📝 LOG CHANNEL CONFIGURATION (SUCCESSFUL JOIN)
        const LOG_CHANNEL_ID = process.env.GUILD_LOG_CHANNEL_ID || process.env.DEV_LOG_CHANNEL_ID;
        const channel = client.channels.cache.get(LOG_CHANNEL_ID) || await client.channels.fetch(LOG_CHANNEL_ID).catch(() => null);
        if (!channel) return;

        // Fetch owner and stats
        const owner = await guild.fetchOwner().catch(() => null);
        const botCount = guild.members.cache.filter(m => m.user.bot).size;
        const userCount = guild.memberCount - botCount;

        // Try to generate an invite link
        let inviteUrl = '`No Permission`';
        const inviteChannel = guild.channels.cache.find(c => c.isTextBased() && c.permissionsFor(guild.members.me).has('CreateInstantInvite'));
        if (inviteChannel) {
            const invite = await inviteChannel.createInvite({ maxAge: 0, maxUses: 0 }).catch(() => null);
            if (invite) inviteUrl = `[Click to Join](${invite.url})`;
        }

        // Global Bot Stats
        const totalServers = client.guilds.cache.size;
        const totalUsers = client.guilds.cache.reduce((acc, g) => acc + g.memberCount, 0);

        // Build Premium CV2 Log
        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## 📥 Bot Joined a New Server!`),
                new TextDisplayBuilder().setContent(
                    `**Server Information**\n` +
                    `<:un_info:1562333980211282041> **Name:** ${guild.name}\n` +
                    `<:Artist:1562334034846027876> **ID:** \`${guild.id}\`\n` +
                    `<:stats:1562334038256123934> **Members:** \`${guild.memberCount}\` (\`${userCount}\` Users | \`${botCount}\` Bots)`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Ownership & Access**\n` +
                    `👑 **Owner:** ${owner ? `**${owner.user.tag}** (\`${owner.id}\`)` : 'Unknown'}\n` +
                    `🔗 **Invite:** ${inviteUrl}\n` +
                    `📝 **Description:** ${guild.description || 'No description provided.'}`
                )
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `**Bot Global Statistics**\n` +
                    `🌐 **Total Servers:** \`${totalServers}\`\n` +
                    `👥 **Total Users:** \`${totalUsers}\`\n` +
                    `-# Timestamp: <t:${Math.floor(Date.now() / 1000)}:R>`
                )
            );

        // Send to log channel with CV2 flags
        await channel.send({
            components: [container],
            flags: MessageFlags.IsComponentsV2,
            allowedMentions: { parse: [] }
        }).catch(err => {
            console.error(`[ERROR] Failed to send GuildJoin log:`, err);
        });

        // Update Top.gg stats
        await updateTopggStats(client);
    }
};
