const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    ChannelType
} = require('discord.js');
const { buildUnbanDM } = require('./testunban');

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Sleep for `ms` milliseconds. */
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/**
 * Unban one user, automatically retrying if Discord returns a 429 rate-limit.
 * Returns true on success, false on permanent failure.
 */
async function safeUnban(guild, userId, reason) {
    const MAX_RETRIES = 5;
    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
        try {
            await guild.bans.remove(userId, reason);
            return true;
        } catch (err) {
            if (err.status === 429 || err.code === 429) {
                const retryAfter = (err.retryAfter || 2) * 1000 + 500; // +500ms safety buffer
                console.warn(`[UNBANALL] Rate limited — waiting ${retryAfter}ms (attempt ${attempt + 1}/${MAX_RETRIES})`);
                await sleep(retryAfter);
            } else {
                console.error(`[UNBANALL] Failed to unban ${userId}: ${err.message}`);
                return false;
            }
        }
    }
    return false;
}

// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unbanall')
        .setDescription('Unban everyone from the server')
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction) {
        const waitMsg = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`<a:loader:1562334042517544980> **Processing...** Fetching ban list...`)
        );
        await interaction.reply({ components: [waitMsg], flags: MessageFlags.IsComponentsV2 });

        try {
            const bans = await interaction.guild.bans.fetch();

            if (bans.size === 0) {
                const con = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### <:info:1562333958090399816> No Bans Found\nThere are no users to unban in this server.`)
                );
                return interaction.editReply({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }

            const guild = interaction.guild;
            const total = bans.size;

            // ── Generate invite once, reused for all DMs ──────────────────────
            let inviteUrl = null;
            if (guild.vanityURLCode) {
                inviteUrl = `https://discord.gg/${guild.vanityURLCode}`;
            } else {
                const primaryChannel = interaction.channel;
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
                        maxAge: 7 * 24 * 60 * 60,
                        maxUses: 0,              // unlimited — everyone can use the same link
                        unique: true,
                        reason: `Unbanall by ${interaction.user.tag}`
                    }).catch(() => null);
                    if (invite) inviteUrl = invite.url;
                }
            }
            // ─────────────────────────────────────────────────────────────────

            const banList = [...bans.values()];
            const BATCH_SIZE = 3;           // unbans per batch (conservative)
            const BATCH_DELAY_MS = 2000;    // 2s between batches → ~1.5 unbans/sec
            const DM_DELAY_MS = 500;        // 500ms between DMs
            const PROGRESS_EVERY = 30;      // update progress message every N users
            let consecutiveRateLimits = 0;  // circuit breaker
            const reason = `Unbanall by ${interaction.user.tag}`;
            const dmContainer = buildUnbanDM(guild, 'You were included in a bulk unban.', inviteUrl);

            let unbanned = 0;
            let failed = 0;
            let dmFailed = 0;
            let lastProgressUpdate = Date.now();

            for (let i = 0; i < banList.length; i += BATCH_SIZE) {
                const batch = banList.slice(i, i + BATCH_SIZE);

                // Process each user in the batch sequentially
                for (const ban of batch) {
                    const ok = await safeUnban(guild, ban.user.id, reason);
                    if (ok) {
                        unbanned++;
                        consecutiveRateLimits = 0; // reset circuit breaker on success
                        ban.user.send({ components: [dmContainer], flags: MessageFlags.IsComponentsV2 })
                            .catch(() => { dmFailed++; });
                        await sleep(DM_DELAY_MS);
                    } else {
                        consecutiveRateLimits++;
                        failed++;
                        // Emergency cooldown: if 3 unbans fail in a row, pause 30s
                        if (consecutiveRateLimits >= 3) {
                            console.warn('[UNBANALL] 3 consecutive failures — emergency 30s cooldown');
                            await sleep(30000);
                            consecutiveRateLimits = 0;
                        }
                    }
                }

                // Update progress every PROGRESS_EVERY users or every 10 seconds
                const processed = Math.min(i + BATCH_SIZE, total);
                if (processed % PROGRESS_EVERY === 0 || Date.now() - lastProgressUpdate > 10000) {
                    const progress = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(
                            `<a:loader:1562334042517544980> **Unbanning in progress...**\n` +
                            `Processed: **${processed}/${total}** — Unbanned: **${unbanned}** — Failed: **${failed}**`
                        )
                    );
                    await interaction.editReply({ components: [progress], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                    lastProgressUpdate = Date.now();
                }

                // Wait between batches (skip delay after the last batch)
                if (i + BATCH_SIZE < banList.length) {
                    await sleep(BATCH_DELAY_MS);
                }
            }

            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(
                    `<:TickYes:1562333941804040233> **Bulk Unban Complete**\n` +
                    `Unbanned: **${unbanned}/${total}** users${failed > 0 ? ` (**${failed}** failed)` : ''}.\n` +
                    `-# DMs delivered: ${unbanned - dmFailed}/${unbanned} (${dmFailed} had DMs closed)`
                )
            );
            return interaction.editReply({ components: [success], flags: MessageFlags.IsComponentsV2 });

        } catch (error) {
            console.error('[UNBANALL] Fatal error:', error);
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** ${error.message}`)
            );
            return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
