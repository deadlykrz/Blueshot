const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionFlagsBits
} = require('discord.js');
const { buildUnbanDM } = require('./testunban');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unban')
        .setDescription('Unbans a user from the server')
        .addStringOption(option =>
            option.setName('id')
                .setDescription('The ID of the user to unban')
                .setRequired(true)
        )
        .addStringOption(option =>
            option.setName('reason')
                .setDescription('Reason for the unban')
                .setRequired(false)
        )
        .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

    async execute(interaction) {
        const targetId = interaction.options.getString('id');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        if (!interaction.guild.members.me.permissions.has(PermissionFlagsBits.BanMembers)) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> I do not have permission to manage bans.')
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        try {
            // Fetch user object before unbanning so we can DM them
            const unbannedUser = await interaction.client.users.fetch(targetId).catch(() => null);

            await interaction.guild.members.unban(targetId, `Unbanned by ${interaction.user.tag}: ${reason}`);

            // ── Moderation log in channel ─────────────────────────────────────
            const container = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## <:antinuke:1562333994652278855> Moderation: User Unbanned`))
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`**User ID:** \`${targetId}\``),
                    new TextDisplayBuilder().setContent(`**Reason:** ${reason}`),
                    new TextDisplayBuilder().setContent(`**Action By:** <@${interaction.user.id}>`)
                );

            await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });

            // ── Send unban notification DM to the unbanned user ───────────────
            if (unbannedUser) {
                const guild = interaction.guild;

                // Try to get a valid invite link for the rejoin button
                let inviteUrl = null;

                if (guild.vanityURLCode) {
                    inviteUrl = `https://discord.gg/${guild.vanityURLCode}`;
                } else {
                    const { ChannelType } = require('discord.js');

                    // Primary: use the channel the command was run in — bot definitely has perms here
                    const primaryChannel = interaction.channel;

                    // Fallback: find the top-most GuildText channel the bot can create invites in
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
                            reason: `Unban notification invite for user ${targetId}`
                        }).catch(e => {
                            console.error(`[UNBAN] Invite creation failed on ${targetChannel.name}: ${e.message}`);
                            return null;
                        });
                        if (invite) inviteUrl = invite.url;
                    }

                    if (!inviteUrl) console.warn(`[UNBAN] Could not generate invite for guild ${guild.id} — button will show fallback.`);
                }


                const dmContainer = buildUnbanDM(guild, reason, inviteUrl);

                await unbannedUser.send({
                    components: [dmContainer],
                    flags: MessageFlags.IsComponentsV2
                }).catch(() => {
                    console.log(`[UNBAN] Could not DM ${targetId} — DMs likely closed.`);
                });
            }

        } catch (error) {
            console.error(error);
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> Failed to unban the user. Make sure the ID is correct and they are banned.`)
            );
            await interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    },
};
