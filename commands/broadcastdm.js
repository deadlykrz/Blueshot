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
        .setName('broadcastdm')
        .setDescription('Send a support server invite DM to all members across all servers')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator), // Ensures only admins see it by default

    async execute(interaction) {
        // Extra security: Only allow bot developers/owners to use this command
        // since DMing thousands of users is a high-risk operation.
        const db = require('../utils/database');
        const botProfile = db.get('bot_profiles', interaction.user.id, { rank: 'User' });

        // This makes sure only Owner or Developer rank can trigger this command.
        if (botProfile.rank !== 'Owner' && botProfile.rank !== 'Developer') {
            return interaction.reply({
                content: '🚫 Only authorized bot developers can use the broadcast command.',
                ephemeral: true
            });
        }

        await interaction.reply({
            content: '⏳ Starting DM broadcast... This will take a while to process all users safely to avoid rate limits.',
            ephemeral: true
        });

        const guilds = interaction.client.guilds.cache;
        let successCount = 0;
        let failCount = 0;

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

        // Collect all unique members to avoid DMing the same person multiple times if they share multiple servers
        const uniqueMembers = new Map();

        for (const guild of guilds.values()) {
            try {
                // Fetch members if not already in cache
                await guild.members.fetch().catch(() => { });
                for (const member of guild.members.cache.values()) {
                    if (!member.user.bot && !uniqueMembers.has(member.user.id)) {
                        uniqueMembers.set(member.user.id, member);
                    }
                }
            } catch (e) {
                console.error(`[BROADCAST] Failed to fetch members for guild ${guild.id}`);
            }
        }

        // Send DMs sequentially with a delay to avoid rate limits
        for (const member of uniqueMembers.values()) {
            try {
                await member.send(dmPayload);
                successCount++;
            } catch (error) {
                console.warn(`[BROADCAST] Failed DM to ${member.user.tag} — Code: ${error.code} | ${error.message}`);
                failCount++;
            }

            // 3-second delay between DMs to stay well within Discord's rate limits
            // Discord allows ~50 DMs per half hour on standard bots, but slower is always safer for mass DMs.
            await new Promise(resolve => setTimeout(resolve, 6000));
        }

        try {
            await interaction.user.send(`✅ **Broadcast complete!**\n- Successfully sent to: \`${successCount}\` users\n- Failed to send: \`${failCount}\` users (DMs closed or blocked)`);
        } catch (e) {
            console.log(`[BROADCAST] Complete. Success: ${successCount}, Failed: ${failCount}`);
        }
    }
};
