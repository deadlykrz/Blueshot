const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const AntiNuke = require('../utils/antinuke');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('unwhitelist')
        .setDescription('Remove a user from the Antinuke whitelist')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addUserOption(opt => opt.setName('user').setDescription('The user to unwhitelist').setRequired(true)),
    name: 'unwhitelist',
    aliases: ['unwl'],
    description: 'Remove a whitelisted user',
    async execute(interaction, args) {
        const isPrefix = !interaction.options;
        const guild = interaction.guild;
        const userObj = isPrefix ? (interaction.mentions.users.first() || interaction.client.users.cache.get(args[0])) : interaction.options.getUser('user');

        const settings = AntiNuke.getSettings(guild.id);

        // Security Check
        if (!AntiNuke.isSecurityUser(guild, interaction.user.id)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> Only the Server Owner, Bot Developers, and Extra Owners can manage the whitelist.'));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (!userObj) {
            const usageEmbed = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:antinuke:1562333994652278855> Unwhitelist Usage`),
                new TextDisplayBuilder().setContent(`Remove a member from the whitelist:\n\n` +
                    `> \`unwhitelist <@user/id>\`\n` +
                    `*Aliases available: unwl*`)
            );
            return interaction.reply({ components: [usageEmbed], flags: MessageFlags.IsComponentsV2 });
        }

        if (!settings.whitelists) settings.whitelists = {};
        if (!settings.whitelist) settings.whitelist = [];

        const isLegacyWhitelisted = settings.whitelist.includes(userObj.id);
        const isAdvancedWhitelisted = !!settings.whitelists[userObj.id];

        if (!isLegacyWhitelisted && !isAdvancedWhitelisted) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **${userObj.tag}** is not currently in the whitelist.`));
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        settings.whitelist = settings.whitelist.filter(id => id !== userObj.id);
        delete settings.whitelists[userObj.id];
        AntiNuke.saveSettings(guild.id, settings);

        const embed = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **${userObj.tag}** removed from whitelist.`));
        return interaction.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 });
    },
};
