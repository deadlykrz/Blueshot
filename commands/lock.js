const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    PermissionFlagsBits,
    ChannelType
} = require('discord.js');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('lock')
        .setDescription('Restrict message permissions')
        .addChannelOption(opt => opt.setName('channel').setDescription('Specific channel to lock').setRequired(false))
        .addStringOption(opt => opt.setName('scope').setDescription('Type "all" to lock every channel').setRequired(false))
        .addStringOption(opt => opt.setName('reason').setDescription('Reason for the lock')),

    async execute(interaction, args) {
        const targetChannel = interaction.options?.getChannel('channel');
        const scope = interaction.options?.getString('scope')?.toLowerCase() || args?.[0]?.toLowerCase();
        const reason = interaction.options?.getString('reason') || (args?.length > 1 ? args.slice(1).join(' ') : 'No reason provided');
        
        // Permission Check
        const isAuthorized = interaction.member.permissions.has(PermissionFlagsBits.ManageChannels) || 
                             interaction.user.id === interaction.guild.ownerId ||
                             interaction.user.id === process.env.OWNER_ID;

        if (!isAuthorized) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## <:antinuke:1562333994652278855> Access Denied'),
                new TextDisplayBuilder().setContent('You need the **Manage Channels** permission to use lockdown commands.')
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // --- GLOBAL SCOPE (LOCK ALL) ---
        if (scope === 'all') {
            await interaction.deferReply();
            const channels = interaction.guild.channels.cache.filter(c => c.type === ChannelType.GuildText);
            let count = 0;

            for (const channel of channels.values()) {
                try {
                    await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
                        SendMessages: false
                    }, { reason: `Global Lockdown by ${interaction.user.tag}: ${reason}` });
                    count++;
                } catch (e) { }
            }

            const globalSuccess = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:antinuke:1562333994652278855> Global Lockdown Executed`),
                new TextDisplayBuilder().setContent(`Successfully secured **${count}** text channels across the server.\n\n**Authorized By:** ${interaction.user.tag}`)
            );
            return interaction.editReply({ components: [globalSuccess], flags: MessageFlags.IsComponentsV2 });
        }

        // --- SINGLE CHANNEL SCOPE ---
        const channel = targetChannel || interaction.channel;
        
        if (!channel.permissionsFor(interaction.guild.members.me).has(PermissionFlagsBits.ManageRoles)) {
            return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> **Error:** I lack permission to modify overwrites.', flags: MessageFlags.Ephemeral });
        }

        await channel.permissionOverwrites.edit(interaction.guild.roles.everyone, {
            SendMessages: false
        }, { reason: `Locked by ${interaction.user.tag}: ${reason}` });

        const success = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### <:antinuke:1562333994652278855> Channel Secured`),
            new TextDisplayBuilder().setContent(`The channel ${channel} has been placed under lockdown.\n\n**Reason:** ${reason}`)
        );
        return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
    },
};
