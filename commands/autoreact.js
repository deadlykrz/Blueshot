const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('autoreact')
        .setDescription('Configure automatic reactions for channels or specific words')
        .addSubcommand(sub => sub.setName('add').setDescription('Add an emoji to react to every message in a channel')
            .addChannelOption(opt => opt.setName('channel').setDescription('The channel').setRequired(true))
            .addStringOption(opt => opt.setName('emoji').setDescription('The emoji').setRequired(true)))
        .addSubcommand(sub => sub.setName('trigger').setDescription('Add an emoji to react when a specific word is said')
            .addStringOption(opt => opt.setName('word').setDescription('The word to trigger on').setRequired(true))
            .addStringOption(opt => opt.setName('emoji').setDescription('The emoji to react with').setRequired(true)))
        .addSubcommand(sub => sub.setName('remove').setDescription('Remove an autoreact setting')
            .addStringOption(opt => opt.setName('target').setDescription('Channel mention or specific word').setRequired(true)))
        .addSubcommand(sub => sub.setName('list').setDescription('List all autoreact configurations'))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),

    async execute(interaction) {
        const { SectionBuilder, ThumbnailBuilder, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');
        const sub = interaction.options.getSubcommand();
        const guildId = interaction.guildId;
        const settings = db.get('autoreact', guildId, { channels: {}, triggers: {} });

        // Ensure legacy data compatibility
        if (!settings.channels && !settings.triggers) {
            const oldData = { ...settings };
            settings.channels = oldData;
            settings.triggers = {};
        }

        if (sub === 'add') {
            const channel = interaction.options.getChannel('channel');
            const emoji = interaction.options.getString('emoji');

            settings.channels[channel.id] = emoji;
            db.set('autoreact', guildId, settings);

            const con = new ContainerBuilder();
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:TickYes:1562333941804040233> Channel Autoreact`),
                    new TextDisplayBuilder().setContent(`> I will now react to every message in the specified channel.\n\n* **Channel:** ${channel}\n* **Emoji:** ${emoji}`)
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.guild.iconURL({ size: 256 }) || 'https://cdn.discordapp.com/embed/avatars/0.png'));

            return interaction.reply({ components: [con.addSectionComponents(section)], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'trigger') {
            const word = interaction.options.getString('word').toLowerCase();
            const emoji = interaction.options.getString('emoji');

            settings.triggers[word] = emoji;
            db.set('autoreact', guildId, settings);

            const con = new ContainerBuilder();
            const section = new SectionBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:TickYes:1562333941804040233> Word Trigger Enabled`),
                    new TextDisplayBuilder().setContent(`> I will now react whenever this word is detected in any channel.\n\n* **Trigger:** \`${word}\`\n* **Emoji:** ${emoji}`)
                )
                .setThumbnailAccessory(new ThumbnailBuilder().setURL(interaction.guild.iconURL({ size: 256 }) || 'https://cdn.discordapp.com/embed/avatars/0.png'));

            return interaction.reply({ components: [con.addSectionComponents(section)], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'remove') {
            const target = interaction.options.getString('target').toLowerCase();
            const channelId = target.replace(/[<#>]/g, '');

            let found = false;
            if (settings.channels[channelId]) {
                delete settings.channels[channelId];
                found = true;
            } else if (settings.triggers[target]) {
                delete settings.triggers[target];
                found = true;
            }

            if (!found) {
                return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> **Error:** No autoreact found for that channel or word.', flags: MessageFlags.Ephemeral });
            }

            db.set('autoreact', guildId, settings);
            const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`### <:utility:1562334087887331333> Configuration Removed\nSuccessfully removed autoreact for \`${target}\`.`));
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }

        if (sub === 'list') {
            const channelKeys = Object.keys(settings.channels || {});
            const triggerKeys = Object.keys(settings.triggers || {});

            if (channelKeys.length === 0 && triggerKeys.length === 0) {
                return interaction.reply({ content: 'No autoreact configurations found.', flags: MessageFlags.Ephemeral });
            }

            const con = new ContainerBuilder()
                .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## <a:Cyan:1562333987836395571> Autoreact Configurations`));

            if (channelKeys.length > 0) {
                const cList = channelKeys.map(id => `* <#${id}>: ${settings.channels[id]}`).join('\n');
                con.addTextDisplayComponents(new TextDisplayBuilder().setContent(`### __Channel Settings__\n${cList}`));
            }

            if (triggerKeys.length > 0) {
                const tList = triggerKeys.map(word => `* \`${word}\`: ${settings.triggers[word]}`).join('\n');
                con.addTextDisplayComponents(new TextDisplayBuilder().setContent(`### __Word Triggers__\n${tList}`));
            }

            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
