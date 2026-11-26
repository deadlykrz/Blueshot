const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('boostrole')
        .setDescription('Create a custom role for server boosters (Boosters Only)')
        .addStringOption(opt => opt.setName('action').setDescription('Action: "create"').setRequired(true).addChoices({ name: 'create', value: 'create' }))
        .addStringOption(opt => opt.setName('name').setDescription('Name for your custom role').setRequired(true))
        .addStringOption(opt => opt.setName('color').setDescription('Hex color code (e.g. #ff0000) for your role').setRequired(false)),

    async execute(interaction) {
        if (!interaction.member.premiumSince && interaction.user.id !== interaction.guild.ownerId) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ❌ Access Denied\nYou must be a **Server Booster** to create a custom role!`));
            return interaction.reply({ components: [err] });
        }

        let action, roleName, roleColor;
        if (interaction.isMock) {
            const args = interaction.originalMessage.content.trim().split(/ +/).slice(1);
            action = args.shift()?.toLowerCase();
            
            if (action !== 'create') {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ❌ Invalid Syntax`),
                    new TextDisplayBuilder().setContent(`**Usage:** \`!btrole create <role name> [hex color]\`\n**Example:** \`!btrole create VIP Booster #ff0000\``)
                );
                return interaction.reply({ components: [err] });
            }
            
            // Extract hex color starting with # anywhere in the string
            const colorIndex = args.findIndex(arg => /^#[0-9A-Fa-f]{6}$/i.test(arg));
            if (colorIndex !== -1) {
                roleColor = args.splice(colorIndex, 1)[0];
            } else {
                // If they provided a 6 character hex without a # at the very end
                const lastArg = args[args.length - 1];
                if (lastArg && /^[0-9A-Fa-f]{6}$/i.test(lastArg)) {
                    roleColor = '#' + args.pop();
                }
            }

            roleName = args.join(' ').trim();
            if (!roleName) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`### ❌ Missing Name`),
                    new TextDisplayBuilder().setContent(`Please provide a name for your role.\n**Usage:** \`!btrole create <role name> [hex color]\`\n**Example:** \`!btrole create VIP Booster #ff0000\``)
                );
                return interaction.reply({ components: [err] });
            }
        } else {
            action = interaction.options.getString('action');
            roleName = interaction.options.getString('name');
            roleColor = interaction.options.getString('color');
            if (roleColor && !/^#?[0-9A-Fa-f]{6}$/i.test(roleColor)) {
                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ❌ Invalid Color\nPlease provide a valid hex color code (e.g., #ff0000).`));
                return interaction.reply({ components: [err] });
            }
            if (roleColor && !roleColor.startsWith('#')) roleColor = '#' + roleColor;
        }

        const customRoles = db.get('custom_boost_roles', interaction.guildId, {});
        if (customRoles[interaction.user.id]) {
            const existingRoleId = customRoles[interaction.user.id];
            const existingRole = interaction.guild.roles.cache.get(existingRoleId);
            if (existingRole) {
                const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ❌ Role Already Exists\nYou already have a custom role: <@&${existingRoleId}>.`));
                return interaction.reply({ components: [err] });
            }
        }

        const premiumRole = interaction.guild.roles.cache.find(r => r.tags?.premiumSubscriberRole);

        try {
            const newRole = await interaction.guild.roles.create({
                name: roleName,
                color: roleColor || undefined,
                permissions: [],
                reason: `Custom Boost Role created by ${interaction.user.tag}`
            });

            if (premiumRole) {
                try {
                    let targetPosition = premiumRole.position + 1;
                    const botPosition = interaction.guild.members.me.roles.highest.position;
                    if (targetPosition >= botPosition) {
                        targetPosition = Math.max(1, botPosition - 1);
                    }
                    await newRole.setPosition(targetPosition);
                } catch (posError) {
                    console.log('Failed to set role position:', posError);
                }
            }

            await interaction.member.roles.add(newRole);

            customRoles[interaction.user.id] = newRole.id;
            db.set('custom_boost_roles', interaction.guildId, customRoles);

            const con = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`### <:TickYes:1562333941804040233> Custom Role Created!`),
                new TextDisplayBuilder().setContent(`Your custom booster role <@&${newRole.id}> has been created and assigned to you.`)
            );
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            console.error(error);
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### ❌ Failed to Create Role\nEnsure my bot role is placed higher than the booster role in the server settings.`));
            return interaction.reply({ components: [err] });
        }
    },
};
