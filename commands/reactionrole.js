const { SlashCommandBuilder, MessageFlags, ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, SeparatorBuilder, SeparatorSpacingSize, EmbedBuilder } = require('discord.js');
const db = require('../utils/database');
const AntiNuke = require('../utils/antinuke');
const emojiStorage = require('../utils/emojiStorage');

module.exports = {
    category: 'Moderation',
    data: new SlashCommandBuilder()
        .setName('reactionrole')
        .setDescription('Manage reaction roles for the server')
        .addSubcommand(sub =>
            sub.setName('add')
                .setDescription('Add a reaction role to an existing message')
                .addStringOption(opt => opt.setName('message_id').setDescription('The ID of the message').setRequired(true))
                .addRoleOption(opt => opt.setName('role').setDescription('The role to assign').setRequired(true))
                .addStringOption(opt => opt.setName('emoji').setDescription('The emoji to use').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('remove')
                .setDescription('Remove a reaction role from a message')
                .addStringOption(opt => opt.setName('message_id').setDescription('The ID of the message').setRequired(true))
                .addStringOption(opt => opt.setName('emoji').setDescription('The emoji to remove').setRequired(true))
        )
        .addSubcommand(sub =>
            sub.setName('setup')
                .setDescription('Interactively create a new reaction role embed')
        ),

    async execute(interaction, args) {
        const isWhitelisted = AntiNuke.isWhitelisted(interaction.guild, interaction.user.id);
        const hasPerm = interaction.member.permissions.has('ManageRoles') || interaction.user.id === interaction.guild.ownerId;

        if (!hasPerm && !isWhitelisted) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## 🛡️ Unauthorized'),
                new TextDisplayBuilder().setContent('You need the **Manage Roles** permission or to be **Whitelisted** to manage reaction roles.')
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const subcommand = interaction.options.getSubcommand();

        if (subcommand === 'add') {
            const messageId = interaction.options.getString('message_id');
            const role = interaction.options.getRole('role');
            const emojiStr = interaction.options.getString('emoji');

            let emojiId = emojiStr;
            const customEmojiMatch = emojiStr.match(/<a?:.+:(\d+)>/);
            if (customEmojiMatch) emojiId = customEmojiMatch[1];

            // Find the message in the current channel or server
            let targetMsg = null;
            try {
                targetMsg = await interaction.channel.messages.fetch(messageId);
            } catch (e) {
                // Try searching all channels if not in current? (Maybe too heavy, let's stick to current channel for now or ask for channel ID)
                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Could not find message with ID \`${messageId}\` in this channel.`));
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
            }

            // Store in DB
            const rrData = db.get('reactionroles', interaction.guild.id, {});
            if (!rrData[messageId]) rrData[messageId] = { channelId: targetMsg.channel.id, reactions: {} };
            
            // Initial attempt with original emoji
            try {
                await targetMsg.react(emojiStr);
                rrData[messageId].reactions[emojiId] = role.id;
            } catch (e) {
                // If it fails and it's a custom emoji, try cloning
                if (emojiId.match(/^\d+$/)) {
                    const cloned = await emojiStorage.ensureEmoji(interaction.client, emojiId);
                    if (cloned) {
                        try {
                            await targetMsg.react(cloned.identifier);
                            // Flash Cleanup: Delete from storage immediately to free up slots
                            // The reaction will stay on the message!
                            await emojiStorage.deleteEmoji(interaction.client, emojiId);

                            rrData[messageId].reactions[emojiId] = role.id;
                            rrData[messageId].reactions[cloned.id] = role.id;
                        } catch (reactErr) {
                            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Failed to react even after cloning. Ensure I have "Use External Emojis" permission.`));
                            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
                        }
                    } else {
                        const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I cannot react with that emoji and cloning failed.`));
                        return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
                    }
                } else {
                    const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** I cannot react with that emoji.`));
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
                }
            }

            console.log(`[BOT] Saving RR for Guild ${interaction.guild.id}:`, JSON.stringify(rrData));
            await db.set('reactionroles', interaction.guild.id, rrData);

            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Reaction Role Added!**\nUsers who react with your emoji on [this message](${targetMsg.url}) will receive the <@&${role.id}> role.`));
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'remove') {
            const messageId = interaction.options.getString('message_id');
            const emojiStr = interaction.options.getString('emoji');

            let emojiId = emojiStr;
            const customEmojiMatch = emojiStr.match(/<a?:.+:(\d+)>/);
            if (customEmojiMatch) emojiId = customEmojiMatch[1];

            const rrData = db.get('reactionroles', interaction.guild.id, {});
            if (!rrData[messageId] || !rrData[messageId].reactions[emojiId]) {
                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** No reaction role found for this emoji on that message.`));
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
            }

            delete rrData[messageId].reactions[emojiId];
            if (Object.keys(rrData[messageId].reactions).length === 0) delete rrData[messageId];
            
            console.log(`[BOT] Updating RR (Remove) for Guild ${interaction.guild.id}:`, JSON.stringify(rrData));
            await db.set('reactionroles', interaction.guild.id, rrData);

            const success = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Reaction Role Removed!**\nEmoji ${emojiStr} is no longer tied to a role on that message.`));
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'setup') {
            // Interactive setup
            return this.interactiveSetup(interaction);
        }
    },

    async interactiveSetup(interaction) {
        const { channel, user, guild } = interaction;

        const mainCon = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:Zeta_games:1562334116261928992> Reaction Role Setup`),
                new TextDisplayBuilder().setContent(`Welcome to the interactive setup! Follow the steps below to create a professional reaction role embed.`)
            )
            .addActionRowComponents(
                new ActionRowBuilder().addComponents(
                    new ButtonBuilder().setCustomId('rr_setup_start').setLabel('Start Setup').setStyle(ButtonStyle.Primary),
                    new ButtonBuilder().setCustomId('rr_setup_cancel').setLabel('Cancel').setStyle(ButtonStyle.Danger)
                )
            );

        const initialMsg = await interaction.reply({ components: [mainCon], flags: MessageFlags.IsComponentsV2 });

        // Note: Actual interactive flow will be handled in interactionCreate.js or via collectors.
        // For simplicity and following the bot's pattern, I'll use a collector here or redirect to interactionCreate.
    }
};
