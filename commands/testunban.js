const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');

// ─────────────────────────────────────────────────────────────────────────────
// Shared helper — builds the unban notification DM payload.
// guild     — the guild the user was unbanned from
// reason    — reason string
// inviteUrl — invite link for the rejoin button
// ─────────────────────────────────────────────────────────────────────────────
function buildUnbanDM(guild, reason, inviteUrl) {
    const container = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### You have been unbanned!`)
        )
        .addSeparatorComponents(
            new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
        )
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(
                `> You have been **UnBanned** from **${guild.name}**.\n` +
                `> You are now free to rejoin the server using the button below.`
            )
        )
        .addSeparatorComponents(
            new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)
        )
        .addActionRowComponents(
            new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel('Rejoin Server')
                    .setStyle(ButtonStyle.Link)
                    .setURL(inviteUrl || 'https://discord.com')
            )
        );

    return container;
}

module.exports = {
    buildUnbanDM,

    data: new SlashCommandBuilder()
        .setName('testunban')
        .setDescription('Preview the unban notification DM that gets sent to unbanned users')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const db = require('../utils/database');
        const botProfile = db.get('bot_profiles', interaction.user.id, { rank: 'User' });

        if (botProfile.rank !== 'Owner' && botProfile.rank !== 'Developer') {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> Only authorized bot developers can use this command.')
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const guild = interaction.guild;

        // ── Resolve invite URL (same logic as /unban) ─────────────────────
        let inviteUrl = null;

        if (guild.vanityURLCode) {
            inviteUrl = `https://discord.gg/${guild.vanityURLCode}`;
        } else {
            const { ChannelType } = require('discord.js');

            // Primary: channel the command was run in — bot already has perms here
            const primaryChannel = interaction.channel;

            // Fallback: top-most GuildText channel with CreateInstantInvite
            const fallbackChannel = guild.channels.cache
                .filter(c =>
                    c.type === ChannelType.GuildText &&
                    c.permissionsFor(guild.members.me)?.has('CreateInstantInvite')
                )
                .sort((a, b) => a.position - b.position)
                .first();

            const targetChannel = primaryChannel || fallbackChannel || guild.systemChannel;

            if (targetChannel) {
                const invite = await targetChannel.createInvite({
                    maxAge: 7 * 24 * 60 * 60, // 7 days
                    maxUses: 1,
                    unique: true,
                    reason: `Test unban preview invite`
                }).catch(e => {
                    console.error(`[TESTUNBAN] Invite creation failed on ${targetChannel.name}: ${e.message}`);
                    return null;
                });
                if (invite) inviteUrl = invite.url;
            }
        }
        // ──────────────────────────────────────────────────────────────────

        const container = buildUnbanDM(guild, 'This is a test — no action was taken.', inviteUrl);

        try {
            await interaction.user.send({ components: [container], flags: MessageFlags.IsComponentsV2 });

            const inviteStatus = guild.vanityURLCode
                ? `-# Rejoin button uses your server's vanity URL.`
                : inviteUrl
                    ? `-# Rejoin button uses a generated invite: ${inviteUrl}`
                    : `-# ⚠️ Could not generate invite — button shows fallback link.`;

            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `<:TickYes:1562333941804040233> **Test DM Sent** — Check your DMs to preview the unban notification.\n` +
                    inviteStatus
                )
            );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });

        } catch (error) {
            console.error(`[TESTUNBAN] DM failed — Code: ${error.code} | ${error.message}`);
            const reason = error.code === 50007
                ? '<:sym_crossCyan:1562333934954610749> Cannot send you a DM. Please open your DMs.'
                : error.code === 429 || error.status === 429
                    ? '⏳ Rate limited. Please wait and try again.'
                    : `<:sym_crossCyan:1562333934954610749> Failed to send test DM. (Error ${error.code ?? 'unknown'}: ${error.message})`;

            const errCon = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(reason)
            );
            return interaction.reply({ components: [errCon], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    }
};
