const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    PermissionFlagsBits
} = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('ignore')
        .setDescription('Disable bot commands in specific channels')
        .addChannelOption(opt => opt.setName('channel').setDescription('The channel to ignore/unignore').setRequired(false))
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageChannels),
    
    name: 'ignore',
    description: 'Disable bot commands in specific channels',

    async execute(interaction, args) {
        const isPrefix = !interaction.options || interaction.isMock;
        let channel;

        if (isPrefix) {
            // Prefix / no-prefix command execution
            if (args && args.length > 0) {
                const arg = args[0];
                
                // Resolve strictly by formatted channel mention <#ID> or raw ID
                const channelId = arg.replace(/[<#>]/g, '');
                channel = interaction.guild.channels.cache.get(channelId);
                
                // If an argument was provided but it couldn't be resolved to any channel
                if (!channel) {
                    const err = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Error:** Channel \`${arg}\` not found.`)
                    );
                    return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 });
                }
            } else {
                // Nothing was provided (just "ignore" or "?ignore")
                channel = interaction.channel;
            }
        } else {
            // Slash command execution
            const optChannel = interaction.options.getChannel('channel');
            if (optChannel) {
                channel = optChannel;
            } else {
                // Slash command run with no argument
                channel = interaction.channel;
            }
        }

        if (!channel) {
            return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> **Error:** Channel not found.', flags: MessageFlags.Ephemeral });
        }
        
        const guildId = interaction.guildId;
        const settings = db.get('ignored_channels', guildId, { channels: [] });

        if (settings.channels.includes(channel.id)) {
            settings.channels = settings.channels.filter(id => id !== channel.id);
            db.set('ignored_channels', guildId, settings);
            const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **${channel.name}** is no longer ignored.`));
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        } else {
            settings.channels.push(channel.id);
            db.set('ignored_channels', guildId, settings);
            const con = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:TickYes:1562333941804040233> **${channel.name}** is now ignored. I will not respond to commands there.`));
            return interaction.reply({ components: [con], flags: MessageFlags.IsComponentsV2 });
        }
    },
};
