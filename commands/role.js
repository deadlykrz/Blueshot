const { 
    SlashCommandBuilder, 
    MessageFlags, 
    ContainerBuilder, 
    TextDisplayBuilder,
    PermissionFlagsBits
} = require('discord.js');
const { buildRoleMainMenu } = require('../utils/roleUI');

/**
 * 🛡️ The Blueshot | Advanced Role Management
 * Optimized for core administrative functions: Panel, Add, and Remove.
 */

module.exports = {
    data: new SlashCommandBuilder()
        .setName('role')
        .setDescription('High-performance role management for server administrators')
        .addSubcommand(sub => sub.setName('panel').setDescription('Open the interactive role dashboard'))
        .addSubcommand(sub => sub.setName('add').setDescription('Add a role to a user')
            .addUserOption(opt => opt.setName('user').setDescription('The user to give the role to').setRequired(true))
            .addRoleOption(opt => opt.setName('role').setDescription('The role to give').setRequired(true)))
        .addSubcommand(sub => sub.setName('remove').setDescription('Remove a role from a user')
            .addUserOption(opt => opt.setName('user').setDescription('The user to remove the role from').setRequired(true))
            .addRoleOption(opt => opt.setName('role').setDescription('The role to remove').setRequired(true))),

    async execute(interaction) {
        const hasPerm = interaction.member.permissions.has(PermissionFlagsBits.ManageRoles) || 
                          interaction.member.permissions.has(PermissionFlagsBits.Administrator) ||
                          interaction.user.id === interaction.guild.ownerId ||
                          interaction.user.id === process.env.OWNER_ID;

        // Security Authorization: Strict Permission Enforcement
        if (!hasPerm) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent('## <:antinuke:1562333994652278855> Access Denied'),
                new TextDisplayBuilder().setContent('You need the **Manage Roles** permission or to be **Whitelisted** to manage server roles.')
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        let subcommand = null;
        try { subcommand = interaction.options.getSubcommand(); } catch (e) { }

        if (!subcommand) {
            const help = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <a:doty:1562333961135325288> Command Intelligence: ROLE`),
                new TextDisplayBuilder().setContent(`**Current Syntax:** \`role [panel] [add] [remove]\`\n\n` +
                    `**Required Arguments:**\n` +
                    `> **[panel]** (Data) : -# Open the interactive role dashboard\n` +
                    `> **[add]** (Data) : -# Add a role to a user\n` +
                    `> **[remove]** (Data) : -# Remove a role from a user`)
            );
            return interaction.reply({ components: [help], flags: MessageFlags.IsComponentsV2 });
        }

        if (subcommand === 'panel') {
            const container = buildRoleMainMenu();
            return await interaction.reply({ components: [container], flags: MessageFlags.IsComponentsV2 });
        }

        // --- Role Logic Core ---
        const role = interaction.options.getRole('role');
        if (!role) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> **Error:** Role not found.', flags: MessageFlags.Ephemeral });

        // Bot Hierarchy Check
        if (role.position >= interaction.guild.members.me.roles.highest.position) {
            return interaction.reply({ content: `<:sym_crossCyan:1562333934954610749> **Hierarchy Error:** I cannot manage the <@&${role.id}> role because it is higher than my highest role.`, flags: MessageFlags.Ephemeral });
        }

        const AntiNuke = require('../utils/antinuke');
        const antinukeSettings = AntiNuke.getSettings(interaction.guild.id);
        const isExtraOwner = antinukeSettings.extraowners && antinukeSettings.extraowners.includes(interaction.user.id);
        const hasNativeRolePerms = interaction.member.permissions.has(PermissionFlagsBits.ManageRoles) || interaction.member.permissions.has(PermissionFlagsBits.Administrator);
        const canBypassHierarchy = interaction.user.id === interaction.guild.ownerId || interaction.user.id === process.env.OWNER_ID || (isExtraOwner && hasNativeRolePerms);

        // User Hierarchy Check
        if (role.position >= interaction.member.roles.highest.position && !canBypassHierarchy) {
            return interaction.reply({ content: `<:sym_crossCyan:1562333934954610749> **Hierarchy Error:** You cannot manage the <@&${role.id}> role because it is equal to or higher than your highest role.`, flags: MessageFlags.Ephemeral });
        }

        // AntiNuke Admin Role Check
        if (role.permissions.has(PermissionFlagsBits.Administrator) && antinukeSettings.enabled) {
            if (!AntiNuke.isWhitelisted(interaction.guild, interaction.user.id, 'role_protection')) {
                return interaction.reply({ content: `<:sym_crossCyan:1562333934954610749> **Security Error:** AntiNuke is enabled. You are not authorized to assign Administrator roles.`, flags: MessageFlags.Ephemeral });
            }
        }

        const member = interaction.options.getMember('user');
        if (!member) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> **Error:** User not found in this server.', flags: MessageFlags.Ephemeral });

        let actionTaken = '';
        try {
            if (subcommand === 'add') {
                if (member.roles.cache.has(role.id)) return interaction.reply({ content: `<:info:1562333958090399816> **${member.user.username}** already has the <@&${role.id}> role.` });
                await member.roles.add(role);
                actionTaken = 'Added';
            } else if (subcommand === 'remove') {
                if (!member.roles.cache.has(role.id)) return interaction.reply({ content: `<:info:1562333958090399816> **${member.user.username}** does not have the <@&${role.id}> role.` });
                await member.roles.remove(role);
                actionTaken = 'Removed';
            }

            const success = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **Role Update Successful**`),
                new TextDisplayBuilder().setContent(`Successfully **${actionTaken}** the <@&${role.id}> role for **${member.user.tag}**.`)
            );
            return interaction.reply({ components: [success], flags: MessageFlags.IsComponentsV2 });
        } catch (err) {
            return interaction.reply({ content: `<:sym_crossCyan:1562333934954610749> **Execution Failed:** ${err.message}`, flags: MessageFlags.Ephemeral });
        }
    },
};
