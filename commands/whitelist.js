const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const AntiNuke = require('../utils/antinuke');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('whitelist')
        .setDescription('Whitelist a user and open their Antinuke configuration')
        .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
        .addUserOption(opt => opt.setName('user').setDescription('The user to whitelist').setRequired(true)),
    name: 'whitelist',
    aliases: ['wl'],
    description: 'Manage whitelisted users',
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

        if (userObj) {
            const AntiNukeUI = require('../utils/antinukeUI');
            const { SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
            
            if (settings.whitelist.includes(userObj.id)) {
                const con = AntiNukeUI.buildUserConfigContainer(userObj.id, settings.whitelists[userObj.id], true, true);
                con.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
                con.addTextDisplayComponents(new TextDisplayBuilder().setContent(`Please unwhitelist the user and then try again.`));
                return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
            } else {
                settings.whitelist.push(userObj.id);
                settings.whitelists[userObj.id] = { anti_ban: false, anti_unban: false, anti_kick: false, anti_bot: false, channel_protection: false, role_protection: false, member_update: false, emoji_sticker: false, guild_settings: false, webhook_security: false, automod_protection: false, guild_events: false, thread_protection: false, invite_protection: false };
                AntiNuke.saveSettings(guild.id, settings);
                
                const con = AntiNukeUI.buildUserConfigContainer(userObj.id, settings.whitelists[userObj.id], true, false);
                con.addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));
                con.addTextDisplayComponents(new TextDisplayBuilder().setContent(`*Powered by Sentinel Development*`));
                return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
            }
        }

        // Default to List
        const list = settings.whitelist.length > 0 ? settings.whitelist.map(id => `<@${id}> (\`${id}\`)`).join('\n') : 'No users whitelisted.';
        const embed = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <:antinuke:1562333994652278855> Whitelisted Users`),
            new TextDisplayBuilder().setContent(list)
        );
        return interaction.reply({ components: [embed], flags: MessageFlags.IsComponentsV2 });
    },
};
