const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    SeparatorBuilder,
    SeparatorSpacingSize,
    PermissionFlagsBits
} = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('warn')
        .setDescription('Manage user warnings')
        .addSubcommand(sub => sub.setName('add').setDescription('Add a warning to a user')
            .addUserOption(opt => opt.setName('target').setDescription('The user to warn').setRequired(true))
            .addStringOption(opt => opt.setName('reason').setDescription('Reason for the warning').setRequired(false)))
        .addSubcommand(sub => sub.setName('list').setDescription('List warnings for a user')
            .addUserOption(opt => opt.setName('target').setDescription('The user to check').setRequired(true)))
        .addSubcommand(sub => sub.setName('clear').setDescription('Clear warnings for a user')
            .addUserOption(opt => opt.setName('target').setDescription('The user to clear').setRequired(true)))
        .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

    async execute(interaction) {
        const sub = interaction.options.getSubcommand();
        const target = interaction.options.getUser('target');
        const guildId = interaction.guildId;

        const allWarns = db.get('warns', guildId, {});
        if (!allWarns[target.id]) allWarns[target.id] = [];

        if (sub === 'add') {
            const reason = interaction.options.getString('reason') || 'No reason provided';
            const warnObj = {
                reason,
                moderator: interaction.user.tag,
                timestamp: Date.now()
            };
            allWarns[target.id].push(warnObj);
            db.set('warns', guildId, allWarns);

            const { logModAction } = require('../utils/modLogger');
            await logModAction(interaction.guild, 'Warning', target, interaction.user, reason);

            const { sendModDM } = require('../utils/modLogger');
            await sendModDM(target, interaction.guild, 'Warning', reason);

            const { SectionBuilder, ThumbnailBuilder } = require('discord.js');
            const con = new ContainerBuilder();
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## ⚠️ Member Warned`),
                    new TextDisplayBuilder().setContent(
                        `> a formal warning has been issued.\n\n` +
                        `* **User:** ${target.tag}\n` +
                        `* **Total:** \`${allWarns[target.id].length} Warnings\`\n` +
                        `* **Reason:** ${reason}`
                    )
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.displayAvatarURL({ size: 256 })));

            con.addSectionComponents(section)
               .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
               .addTextDisplayComponents(new TextDisplayBuilder().setContent(`-# Action by ${interaction.user.tag}`));

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'list') {
            const warns = allWarns[target.id];
            if (warns.length === 0) {
                const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:check:1562334156388704306> **${target.tag}** has no active warnings.`));
                return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            const { SectionBuilder, ThumbnailBuilder } = require('discord.js');
            const warnList = warns.map((w, i) => `> **${i + 1}.** ${w.reason} \n> -# Moderated by: ${w.moderator} | <t:${Math.floor(w.timestamp / 1000)}:R>`).join('\n\n');
            
            const con = new ContainerBuilder();
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## 📜 Warning Records`),
                    new TextDisplayBuilder().setContent(`**Target:** ${target.tag} (\`${target.id}\`)\n\n${warnList}`)
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(target.displayAvatarURL({ size: 256 })));

            con.addSectionComponents(section);
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'clear') {
            delete allWarns[target.id];
            db.set('warns', guildId, allWarns);
            const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:check:1562334156388704306> Cleared all warnings for **${target.tag}**.`));
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
