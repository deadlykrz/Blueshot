const { SlashCommandBuilder, ContainerBuilder, TextDisplayBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roleicon')
        .setDescription('Set or remove a role icon (Server Booster/Premium Only).')
        .addRoleOption(opt => opt.setName('role').setDescription('The role to update').setRequired(true))
        .addStringOption(opt => opt.setName('emoji').setDescription('The emoji to set (use "none" to remove)').setRequired(true))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles),

    async execute(interaction) {
        const role = interaction.options.getRole('role');
        const input = interaction.options.getString('emoji');

        if (!interaction.guild.premiumTier || interaction.guild.premiumTier < 2) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Server Boost Level Too Low**\nRole icons require a Level 2 boosted server.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        try {
            if (input.toLowerCase() === 'none') {
                await role.setIcon(null);
                await role.setUnicodeEmoji(null);
                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Role Icon Removed:** Successfully cleared the icon for <@&${role.id}>.`));
                return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
            }

            // Custom Emoji Detection
            const customEmojiRegex = /<a?:[a-zA-Z0-9_]+:([0-9]+)>/;
            const match = input.match(customEmojiRegex);

            if (match) {
                const emojiId = match[1];
                const emoji = interaction.guild.emojis.cache.get(emojiId);

                if (!emoji) {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Invalid Emoji**\nPlease select a custom emoji from **this server**. Icons from other servers cannot be used.'));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
                }

                await role.setIcon(emoji.url);
                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Role Icon Updated:** Set to custom emoji ${input} for <@&${role.id}>.`));
                return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
            } else {
                // Assume Unicode Emoji
                await role.setUnicodeEmoji(input);
                const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Role Icon Updated:** Set to unicode emoji ${input} for <@&${role.id}>.`));
                return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
            }
        } catch (err) {
            const errorCon = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:sym_crossCyan:1562333934954610749> Action Failed\n${err.message}\n-# Ensure the bot has "Manage Roles" and is higher than the target role.`));
            return interaction.reply({ components: [errorCon], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    },
};
