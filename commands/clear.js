const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    PermissionFlagsBits,
    SectionBuilder,
    ThumbnailBuilder
} = require('discord.js');

/**
 * 🧹 The Blueshot | High-Fidelity Message Purge
 * Features:
 * - Smart Filters (Bots, Humans, Links, Embeds, Images)
 * - User-Specific Purging
 * - Safe Delete (Skip pinned messages)
 * - Auto-Cleaning Feedback
 */

module.exports = {
    data: new SlashCommandBuilder()
        .setName('clear')
        .setDescription('Advanced message purging with high-fidelity filters')
        .addIntegerOption(opt => opt.setName('amount').setDescription('Number of messages to scan (Max 100)').setRequired(true).setMinValue(1).setMaxValue(100))
        .addStringOption(opt => opt.setName('filter').setDescription('Filter type to apply').addChoices(
            { name: 'Bots Only', value: 'bots' },
            { name: 'Humans Only', value: 'humans' },
            { name: 'Embeds & Links', value: 'links' },
            { name: 'Images & Files', value: 'files' },
            { name: 'Everything', value: 'all' }
        ))
        .addUserOption(opt => opt.setName('user').setDescription('Purge messages from a specific user only'))
        .addStringOption(opt => opt.setName('reason').setDescription('Reason for the purge')),

    async execute(interaction) {
        const amount = interaction.options.getInteger('amount');
        const filter = interaction.options.getString('filter') || 'all';
        const targetUser = interaction.options.getUser('user');
        const reason = interaction.options.getString('reason') || 'No reason provided';

        // Resolve owner status — works for both slash (via db) and prefix (mock sets isOwner)
        const db = require('../utils/database');
        const isOwner = interaction.isOwner || db.isDeveloper(interaction.user.id);

        // Guard: amount must be a valid integer (prefix commands may pass null/NaN)
        if (!amount || isNaN(amount) || amount < 1) {
            return interaction.reply({ content: `<:sym_crossCyan:1562333934954610749> **Usage:** \`clear <amount 1-100> [filter] [user]\``, flags: MessageFlags.Ephemeral });
        }

        // User permission check — bot owner bypasses this
        if (!isOwner && !interaction.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
            return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> **Error:** You need the `Manage Messages` permission to use this.', flags: MessageFlags.Ephemeral });
        }

        // Bot capability check — bot owner bypasses this too (attempt will fail gracefully in catch if bot truly lacks perms)
        if (!isOwner && !interaction.guild.members.me.permissions.has(PermissionFlagsBits.ManageMessages)) {
            return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> **Error:** I lack the `Manage Messages` permission.', flags: MessageFlags.Ephemeral });
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });


        try {
            const scanAmount = Math.min(amount + 1, 100);
            const messages = await interaction.channel.messages.fetch({ limit: scanAmount });
            let toDelete = messages;

            // If it's a prefix command (mock interaction), ensure the trigger message is included
            // but we'll let the standard filtering handle the rest.
            // Note: messages.fetch includes the trigger message if it's the most recent.

            // Apply Filters
            if (targetUser) {
                toDelete = toDelete.filter(m => m.author.id === targetUser.id);
            }

            switch (filter) {
                case 'bots': toDelete = toDelete.filter(m => m.author.bot); break;
                case 'humans': toDelete = toDelete.filter(m => !m.author.bot); break;
                case 'links': toDelete = toDelete.filter(m => m.embeds.length > 0 || m.content.includes('http')); break;
                case 'files': toDelete = toDelete.filter(m => m.attachments.size > 0); break;
            }

            // If it's a prefix command, ALWAYS include the trigger message in the deletion set
            if (interaction.isMock && interaction.originalMessage) {
                toDelete.set(interaction.originalMessage.id, interaction.originalMessage);
            }

            // Never delete pinned messages via bulk purge for safety
            toDelete = toDelete.filter(m => !m.pinned);

            if (toDelete.size === 0) {
                return interaction.editReply({ content: `<:info:1562333958090399816> No messages found matching the selected filters within the last \`${scanAmount}\` messages.` });
            }

            const deleted = await interaction.channel.bulkDelete(toDelete, true);


            const container = new ContainerBuilder();
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 🧹 Channel Sanitized`),
                    new TextDisplayBuilder().setContent(
                        `**Status:** Successfully purged matching messages.\n\n` +
                        `<a:doty:1562333961135325288> **Deleted:** \`${deleted.size}\` messages\n` +
                        `<a:doty:1562333961135325288> **Filter:** \`${filter.toUpperCase()}\`${targetUser ? ` (User: ${targetUser.tag})` : ''}\n`


                    )
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.user.displayAvatarURL({ size: 1024, extension: 'png' })));

            container.addSectionComponents(section)
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Executed by ${interaction.user.tag}`));

            // Send non-ephemeral success message that auto-deletes
            const successMsg = await interaction.channel.send({ components: [container], flags: MessageFlags.IsComponentsV2 });
            setTimeout(() => successMsg.delete().catch(() => { }), 5000);

            await interaction.deleteReply().catch(() => { });
        } catch (error) {
            console.error('[CLEAR ERROR]', error);
            await interaction.editReply({ content: `<:sym_crossCyan:1562333934954610749> **Purge Failed:** ${error.message}` });
        }
    },
};
