const {
    SlashCommandBuilder,
    PermissionFlagsBits,
    ContainerBuilder,
    TextDisplayBuilder,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MessageFlags,
    ChannelType,
    OverwriteType
} = require('discord.js');
const db = require('../utils/database');

// Channel name → log type key mapping
const LOG_TYPES = [
    { key: 'server', label: 'Server Logs', channelName: 'server-logs', desc: 'Guild updates, emoji/sticker changes, invites' },
    { key: 'mod', label: 'Mod Logs', channelName: 'mod-logs', desc: 'Ban, kick, warn, timeout, unban' },
    { key: 'member', label: 'Member Logs', channelName: 'member-logs', desc: 'Join, leave, nickname change, boost' },
    { key: 'message', label: 'Message Logs', channelName: 'message-logs', desc: 'Message delete & edit' },
    { key: 'voice', label: 'Voice Logs', channelName: 'voice-logs', desc: 'VC join, leave, move, mute, deafen' },
    { key: 'role', label: 'Role Logs', channelName: 'role-logs', desc: 'Role create/update/delete, member role changes' },
    { key: 'channel', label: 'Channel Logs', channelName: 'channel-logs', desc: 'Channel create, update, delete' },
];

module.exports = {
    data: new SlashCommandBuilder()
        .setName('logging')
        .setDescription('Configure server logging channels')
        .addSubcommand(sub =>
            sub.setName('setup')
                .setDescription('Auto-create a private Blueshot Logging category with all log channels'))
        .addSubcommand(sub =>
            sub.setName('set')
                .setDescription('Manually set a log channel for a specific log type')
                .addStringOption(opt =>
                    opt.setName('type')
                        .setDescription('The type of logs to configure')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Server Logs', value: 'server' },
                            { name: 'Mod Logs', value: 'mod' },
                            { name: 'Member Logs', value: 'member' },
                            { name: 'Message Logs', value: 'message' },
                            { name: 'Voice Logs', value: 'voice' },
                            { name: 'Role Logs', value: 'role' },
                            { name: 'Channel Logs', value: 'channel' },
                        ))
                .addChannelOption(opt =>
                    opt.setName('channel')
                        .setDescription('The channel to send these logs to')
                        .addChannelTypes(ChannelType.GuildText)
                        .setRequired(true)))
        .addSubcommand(sub =>
            sub.setName('disable')
                .setDescription('Disable a specific log type')
                .addStringOption(opt =>
                    opt.setName('type')
                        .setDescription('The log type to disable')
                        .setRequired(true)
                        .addChoices(
                            { name: 'Server Logs', value: 'server' },
                            { name: 'Mod Logs', value: 'mod' },
                            { name: 'Member Logs', value: 'member' },
                            { name: 'Message Logs', value: 'message' },
                            { name: 'Voice Logs', value: 'voice' },
                            { name: 'Role Logs', value: 'role' },
                            { name: 'Channel Logs', value: 'channel' },
                        )))
        .addSubcommand(sub =>
            sub.setName('disableall')
                .setDescription('Disable all logging in this server'))
        .addSubcommand(sub =>
            sub.setName('status')
                .setDescription('View the current logging configuration'))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const guildId = interaction.guildId;
        const guild = interaction.guild;
        const settings = db.get('server_logging', guildId, {});

        // ── SETUP ────────────────────────────────────────────────────────────
        if (sub === 'setup') {
            // Check bot has ManageChannels
            if (!guild.members.me.permissions.has(PermissionFlagsBits.ManageChannels)) {
                const err = new ContainerBuilder()
                    .setAccentColor(0xED4245)
                    .addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`### Missing Permission`),
                        new TextDisplayBuilder().setContent(`I need the **Manage Channels** permission to create the logging category and channels.`)
                    );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            await interaction.deferReply({ ephemeral: true });

            // Permission overwrites: deny @everyone ViewChannel, allow the bot
            const everyoneDeny = {
                id: guild.roles.everyone.id,
                type: OverwriteType.Role,
                deny: [PermissionFlagsBits.ViewChannel],
            };
            const botAllow = {
                id: guild.members.me.id,
                type: OverwriteType.Member,
                allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
            };

            // Create category
            const category = await guild.channels.create({
                name: 'Blueshot Logging',
                type: ChannelType.GuildCategory,
                permissionOverwrites: [everyoneDeny, botAllow],
            });

            // Create each log channel under the category and save to settings
            const created = [];
            for (const t of LOG_TYPES) {
                const ch = await guild.channels.create({
                    name: t.channelName,
                    type: ChannelType.GuildText,
                    parent: category.id,
                    permissionOverwrites: [everyoneDeny, botAllow],
                    topic: `${t.label} — ${t.desc}`,
                });
                settings[t.key] = ch.id;
                created.push(`**${t.label}:** <#${ch.id}>`);
            }

            await db.set('server_logging', guildId, settings);

            const con = new ContainerBuilder()
                .setAccentColor(0x57F287)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ✅ Logging Setup Complete`),
                    new TextDisplayBuilder().setContent(
                        `A private **Blueshot Logging** category has been created with all log channels.\n` +
                        `@everyone cannot view any of these channels.\n\n` +
                        created.join('\n')
                    )
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`-# You can use \`/logging set\` to override individual channels anytime.`)
                );

            return interaction.editReply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        // ── STATUS ───────────────────────────────────────────────────────────
        if (sub === 'status') {
            let statusLines = '';
            for (const t of LOG_TYPES) {
                const chId = settings[t.key];
                statusLines += `**${t.label}:** ${chId ? `<#${chId}>` : '`Disabled`'}\n`;
            }

            const con = new ContainerBuilder()
                .setAccentColor(0x5865F2)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## Logging Configuration`),
                    new TextDisplayBuilder().setContent(`Here are the currently configured log channels for **${guild.name}**:\n\n${statusLines}`)
                )
                .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`-# Use \`/logging setup\` to auto-create all channels, or \`/logging set\` to configure individually.`)
                );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // ── DISABLE ALL ──────────────────────────────────────────────────────
        if (sub === 'disableall') {
            await db.set('server_logging', guildId, {});

            const con = new ContainerBuilder()
                .setAccentColor(0xED4245)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ✅ All Logging Disabled`),
                    new TextDisplayBuilder().setContent(`All log channels have been cleared. No events will be logged until you reconfigure them.`)
                );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // ── DISABLE ONE ──────────────────────────────────────────────────────
        if (sub === 'disable') {
            const type = interaction.options.getString('type');
            const typeInfo = LOG_TYPES.find(t => t.key === type);

            settings[type] = null;
            await db.set('server_logging', guildId, settings);

            const con = new ContainerBuilder()
                .setAccentColor(0xED4245)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ✅ ${typeInfo.label} Disabled`),
                    new TextDisplayBuilder().setContent(`The **${typeInfo.label}** channel has been cleared. These events will no longer be logged.`)
                );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        // ── SET ──────────────────────────────────────────────────────────────
        if (sub === 'set') {
            const type = interaction.options.getString('type');
            const channel = interaction.options.getChannel('channel');
            const typeInfo = LOG_TYPES.find(t => t.key === type);

            settings[type] = channel.id;
            await db.set('server_logging', guildId, settings);

            const con = new ContainerBuilder()
                .setAccentColor(0x57F287)
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ✅ ${typeInfo.label} Set`),
                    new TextDisplayBuilder().setContent(
                        `**${typeInfo.label}** will now be sent to ${channel}.\n` +
                        `-# Logs include: ${typeInfo.desc}.`
                    )
                );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }
    }
};
