const {
    SlashCommandBuilder,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('testdm')
        .setDescription('Test the broadcast DM embed by sending it to yourself')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

    async execute(interaction) {
        const db = require('../utils/database');
        const botProfile = db.get('bot_profiles', interaction.user.id, { rank: 'User' });

        // Ensure only developers/owners can use this
        if (botProfile.rank !== 'Owner' && botProfile.rank !== 'Developer') {
            return interaction.reply({
                content: '🚫 Only authorized bot developers can use the testdm command.',
                ephemeral: true
            });
        }

        const container = {
            type: 17, // Container
            components: [
                {
                    type: 10, // Text Display
                    content: '### Join our community!'
                },
                { type: 14, style: 1 }, // Divider
                {
                    type: 10,
                    content: '> Need Help, Want To Chat, Just Hangout?\n> Join Our **[Support Server](https://discord.gg/3HYkqmuVth)** Today and Get the chance to Win **Premium**!'
                },
                { type: 14, style: 1 }, // Divider
                {
                    type: 1, // Action Row
                    components: [
                        new ButtonBuilder()
                            .setLabel('Support Server')
                            .setURL('https://discord.gg/3HYkqmuVth')
                            .setStyle(ButtonStyle.Link)
                            .toJSON()
                    ]
                }
            ]
        };

        const dmPayload = {
            components: [container],
            flags: MessageFlags.IsComponentsV2
        };

        try {
            await interaction.user.send(dmPayload);
            await interaction.reply({
                content: '✅ Test DM sent (CV2 Format)! Please check your direct messages to preview it.',
                ephemeral: true
            });
        } catch (error) {
            console.error(`[TESTDM] Failed to DM ${interaction.user.tag} — Code: ${error.code} | Status: ${error.status} | Message: ${error.message}`);

            // Error 50007 = Cannot send messages to this user (DMs closed)
            // Error 429   = Rate limited
            const reason = error.code === 50007
                ? '❌ Cannot send you a DM. Please make sure your DMs are open and you are not blocking server members.'
                : error.code === 429 || error.status === 429
                ? '⏳ The bot is currently rate limited by Discord for sending DMs. Please wait a while and try again.'
                : `❌ Failed to send Test DM. (Error ${error.code ?? error.status ?? 'unknown'}: ${error.message})`;

            await interaction.reply({ content: reason, ephemeral: true });
        }
    }
};
