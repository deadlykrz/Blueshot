const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
const db = require('../utils/database');

function buildConfigDashboard(guild, settings, prefix) {
    const listKeys = Object.keys(settings.responders || {});
    
    const con = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## <:TickYes:1562333941804040233> Autoresponder Manager`),
            new TextDisplayBuilder().setContent(`Configure custom triggers and automatic replies in this server.\n\n` +
                `### 🛠️ __Commands & Syntax:__\n` +
                `* **Add:** \`${prefix}ar add <trigger> | <response> [modifier]\`\n` +
                `* **Remove:** \`${prefix}ar remove <trigger>\`\n` +
                `* **List:** \`${prefix}ar list\`\n\n` +
                `### 💡 __Concrete Examples:__\n` +
                `* **Exact Match (Default):**\n` +
                `  └─> \`${prefix}ar add ping | pong\`\n` +
                `* **Partial Match (Contains):**\n` +
                `  └─> \`${prefix}ar add hello | Hey {user}! [Partial Match]\`\n\n` +
                `### 📝 __Supported Placeholders:__\n` +
                `\`{user}\` (mentions user) | \`{server}\` (server name) | \`{member_count}\` (server members)`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    if (listKeys.length > 0) {
        const count = listKeys.length;
        con.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`*Currently running **${count}** custom autoresponders. Use \`${prefix}ar list\` to view them all.*`)
        );
    } else {
        con.addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`*No autoresponders configured yet. Create one with the commands above!*`)
        );
    }
    return con;
}

module.exports = {
    data: new SlashCommandBuilder()
        .setName('autoresponder')
        .setDescription('Configure automatic text responses to specific trigger words or phrases')
        .addSubcommand(sub => sub.setName('add')
            .setDescription('Add a new autoresponder rule')
            .addStringOption(opt => opt.setName('trigger').setDescription('The word or phrase that triggers the bot').setRequired(true))
            .addStringOption(opt => opt.setName('response').setDescription('The response message (Supports {user}, {server}, {member_count})').setRequired(true))
            .addStringOption(opt => opt.setName('match_type')
                .setDescription('Exact match or partial word matches')
                .setRequired(false)
                .addChoices(
                    { name: 'Exact Match', value: 'exact' },
                    { name: 'Partial Match (Contains)', value: 'contains' }
                )))
        .addSubcommand(sub => sub.setName('remove')
            .setDescription('Remove an existing autoresponder rule')
            .addStringOption(opt => opt.setName('trigger').setDescription('The trigger word/phrase to remove').setRequired(true)))
        .addSubcommand(sub => sub.setName('list')
            .setDescription('List all configured autoresponder rules'))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
    
    name: 'autoresponder',
    aliases: ['ar'],
    description: 'Configure server autoresponders (Supports both prefix and no-prefix configurations)',

    async execute(interaction, args) {
        const { SectionBuilder, ThumbnailBuilder } = require('discord.js');
        const isPrefix = !interaction.options || interaction.isMock;
        const sub = isPrefix ? (args && args[0] ? args[0].toLowerCase() : '') : (interaction.options.getSubcommand ? interaction.options.getSubcommand() : 'list');
        const guildId = interaction.guildId;
        const settings = db.get('autoresponder', guildId, { responders: {} });

        // Find prefix for server help menu
        const prefixData = db.get('prefixes', guildId, { prefix: '?' });
        const prefix = prefixData.prefix;

        if (!sub || (isPrefix && !['add', 'remove', 'list'].includes(sub))) {
            return interaction.reply({ components: [buildConfigDashboard(interaction.guild, settings, prefix)], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'add') {
            let trigger, response, matchType = 'exact';

            if (isPrefix) {
                let argStr = args.slice(1).join(' ');
                
                // 1. Detect match type suffix at the very end
                const lowerStr = argStr.toLowerCase();
                if (lowerStr.endsWith('[partial match]') || 
                    lowerStr.endsWith('[partial]') || 
                    lowerStr.endsWith('[contains]') || 
                    lowerStr.endsWith('contains') || 
                    lowerStr.endsWith('-contains') || 
                    lowerStr.endsWith('--contains') || 
                    lowerStr.endsWith('partial') || 
                    lowerStr.endsWith('-partial') || 
                    lowerStr.endsWith('--partial')) {
                    
                    matchType = 'contains';
                    
                    const suffixPatterns = [
                        /\[partial match\]$/i,
                        /\[partial\]$/i,
                        /\[contains\]$/i,
                        /\bcontains$/i,
                        /-contains$/i,
                        /--contains$/i,
                        /\bpartial$/i,
                        /-partial$/i,
                        /--partial$/i
                    ];
                    for (const pattern of suffixPatterns) {
                        if (pattern.test(argStr)) {
                            argStr = argStr.replace(pattern, '').trim();
                            break;
                        }
                    }
                } else if (lowerStr.endsWith('[exact match]') || 
                           lowerStr.endsWith('[exact]') || 
                           lowerStr.endsWith('exact') || 
                           lowerStr.endsWith('-exact') || 
                           lowerStr.endsWith('--exact')) {
                           
                    matchType = 'exact';
                    
                    const suffixPatterns = [
                        /\[exact match\]$/i,
                        /\[exact\]$/i,
                        /\bexact$/i,
                        /-exact$/i,
                        /--exact$/i
                    ];
                    for (const pattern of suffixPatterns) {
                        if (pattern.test(argStr)) {
                            argStr = argStr.replace(pattern, '').trim();
                            break;
                        }
                    }
                }

                // 2. Parse Trigger & Response from remaining string
                if (argStr.includes('|')) {
                    const parts = argStr.split('|');
                    trigger = parts[0].trim();
                    response = parts.slice(1).join('|').trim();
                } else {
                    const words = argStr.split(/ +/);
                    trigger = words[0];
                    response = words.slice(1).join(' ');
                }
            } else {
                trigger = interaction.options.getString('trigger');
                response = interaction.options.getString('response');
                matchType = interaction.options.getString('match_type') || 'exact';
            }

            if (!trigger || !response) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Invalid Syntax!**\nUse: \`${prefix}ar add <trigger> | <response> [exact/contains]\``)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            settings.responders[trigger.toLowerCase()] = {
                trigger,
                response,
                matchType
            };

            db.set('autoresponder', guildId, settings);

            const con = new ContainerBuilder();
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:TickYes:1562333941804040233> Autoresponder Added`),
                    new TextDisplayBuilder().setContent(`> The autoresponder has been successfully registered.\n\n* **Trigger:** \`${trigger}\`\n* **Match Type:** \`${matchType === 'exact' ? 'Exact Match' : 'Partial Match (Contains)'}\`\n* **Response:** ${response}`)
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.guild.iconURL({ size: 256 }) || 'https://cdn.discordapp.com/embed/avatars/0.png'));

            return interaction.reply({ components: [con.addSectionComponents(section)], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'remove') {
            const trigger = isPrefix ? args.slice(1).join(' ').toLowerCase() : (interaction.options.getString('trigger') ? interaction.options.getString('trigger').toLowerCase() : '');

            if (!trigger) {
                const err = new ContainerBuilder().addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Invalid Syntax!**\nUse: \`${prefix}ar remove <trigger>\``)
                );
                return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
            }

            if (!settings.responders || !settings.responders[trigger]) {
                return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> **Error:** No autoresponder rule exists for that trigger.', flags: MessageFlags.Ephemeral });
            }

            const originalTrigger = settings.responders[trigger].trigger;
            delete settings.responders[trigger];
            db.set('autoresponder', guildId, settings);

            const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:utility:1562334087887331333> Autoresponder Removed\nSuccessfully removed the rule for \`${originalTrigger}\`.`));
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'list') {
            const responderKeys = Object.keys(settings.responders || {});

            if (responderKeys.length === 0) {
                return interaction.reply({ content: 'No autoresponder rules configured in this server.', flags: MessageFlags.Ephemeral });
            }

            const con = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <a:Cyan:1562333987836395571> Server Autoresponders`),
                    new TextDisplayBuilder().setContent(`Here are all the custom automatic response rules in **${interaction.guild.name}**:\n`)
                );

            const listStr = responderKeys.map(k => {
                const item = settings.responders[k];
                return `* **\`${item.trigger}\`** \`(${item.matchType === 'exact' ? 'exact' : 'contains'})\`\n  └─> ${item.response}`;
            }).join('\n\n');

            con.addTextDisplayComponents(
                new TextDisplayBuilder().setContent(listStr),
                new TextDisplayBuilder().setContent(`\n-# **Variables allowed in response:**\n-# \`{user}\` (mention user) | \`{server}\` (server name) | \`{member_count}\` (member count)`)
            );

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
