const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, EmbedBuilder } = require('discord.js');
const db = require('../utils/database');
const WelcomerUI = require('../utils/welcomerUI');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('greet')
        .setDescription('Configure the server welcomer system')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
        .addSubcommand(sub => sub.setName('setup').setDescription('Open the interactive dashboard'))
        .addSubcommand(sub => sub.setName('channel').setDescription('Set welcome channel for a slot')
            .addStringOption(opt => opt.setName('slot').setDescription('Slot ID (1, 2, or 3)').setRequired(true))
            .addChannelOption(opt => opt.setName('channel').setDescription('The channel to send messages in').setRequired(true)))
        .addSubcommand(sub => sub.setName('status').setDescription('Toggle a welcome slot on/off')
            .addStringOption(opt => opt.setName('slot').setDescription('Slot ID (1, 2, or 3)').setRequired(true)))
        .addSubcommand(sub => sub.setName('autodelete').setDescription('Set auto-delete timer for a slot')
            .addStringOption(opt => opt.setName('slot').setDescription('Slot ID (1, 2, or 3)').setRequired(true))
            .addStringOption(opt => opt.setName('time').setDescription('Duration (e.g. 10s, 1m, or Off)').setRequired(true)))
        .addSubcommand(sub => sub.setName('test').setDescription('Send a test welcome message')
            .addStringOption(opt => opt.setName('slot').setDescription('Slot ID (1, 2, or 3)').setRequired(true)))
        .addSubcommand(sub => sub.setName('config').setDescription('View current welcomer configuration'))
        .addSubcommand(sub => sub.setName('reset').setDescription('Reset a slot or all config')
            .addStringOption(opt => opt.setName('target').setDescription('Slot ID or "all"').setRequired(true)))
        .addSubcommand(sub => sub.setName('dm').setDescription('Toggle DM welcome on/off'))
        .addSubcommand(sub => sub.setName('leave').setDescription('Set goodbye channel')
            .addChannelOption(opt => opt.setName('channel').setDescription('The channel for goodbye messages').setRequired(true)))
        .addSubcommand(sub => sub.setName('help').setDescription('Show help documentation')),

    async execute(interaction, args) {
        let subcommand = null;
        try { subcommand = interaction.options.getSubcommand(); } catch (e) { subcommand = args?.[0]?.toLowerCase(); }

        const guildId = interaction.guildId;
        const settings = db.get('welcomer', guildId, {
            slots: {
                '1': { enabled: false, type: 'None', channelId: null, data: {} },
                '2': { enabled: false, type: 'None', channelId: null, data: {} },
                '3': { enabled: false, type: 'None', channelId: null, data: {} }
            },
            dm: { enabled: false, data: {} },
            leave: { enabled: false, data: {} },
            pingRole: null
        });

        // Defensive checks to prevent undefined errors if DB structure was mutated
        settings.slots = settings.slots || {};
        settings.slots['1'] = settings.slots['1'] || { enabled: false, type: 'None', channelId: null, data: {} };
        settings.slots['2'] = settings.slots['2'] || { enabled: false, type: 'None', channelId: null, data: {} };
        settings.slots['3'] = settings.slots['3'] || { enabled: false, type: 'None', channelId: null, data: {} };
        settings.dm = settings.dm || { enabled: false, data: {} };
        settings.leave = settings.leave || { enabled: false, data: {} };

        if (!subcommand || subcommand === 'help') {
            const helpEmbed = new EmbedBuilder()
                .setTitle('👋 Welcomer Command Protocol')
                .setColor('#f9c314')
                .setDescription(
                    `\`greet setup\` — Interactive dashboard\n` +
                    `\`greet channel [1|2|3] #channel\` — Set welcome channel\n` +
                    `\`greet status [1|2|3]\` — Toggle slot on/off\n` +
                    `\`greet autodelete [1|2|3] <time>\` — Auto-delete timer\n` +
                    `\`greet test [1|2|3]\` — Send test message\n` +
                    `\`greet config\` — View current configuration\n` +
                    `\`greet reset [1|2|3|all]\` — Reset slot or all config\n` +
                    `\`greet dm\` — Toggle DM welcome on/off\n` +
                    `\`greet leave #channel\` — Set goodbye channel\n` +
                    `\`greet help\` — Show this message`
                );
            return await interaction.reply({ embeds: [helpEmbed] });
        }

        if (subcommand === 'setup') {
            const dashboard = WelcomerUI.buildMainDashboard(interaction.guild, settings);
            return await interaction.reply({ components: [dashboard], flags: MessageFlags.IsComponentsV2 });
        }

        const getSlot = () => {
            let s = null;
            try { s = interaction.options.getString('slot'); } catch (e) { s = args?.[1]; }
            return ['1', '2', '3'].includes(s) ? s : null;
        };

        if (subcommand === 'channel') {
            const slotId = getSlot();
            if (!slotId) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> Invalid slot ID. Use 1, 2, or 3.', flags: MessageFlags.Ephemeral });
            let channel = null;
            try { channel = interaction.options.getChannel('channel'); } catch (e) { channel = interaction.mentions.channels.first(); }
            if (!channel) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> Please mention a valid text channel.', flags: MessageFlags.Ephemeral });

            settings.slots[slotId].channelId = channel.id;
            db.set('welcomer', guildId, settings);
            return interaction.reply({ content: `<:TickYes:1562333941804040233> **Slot ${slotId}** channel set to ${channel}.` });
        }

        if (subcommand === 'status') {
            const slotId = getSlot();
            if (!slotId) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> Invalid slot ID. Use 1, 2, or 3.', flags: MessageFlags.Ephemeral });
            settings.slots[slotId].enabled = !settings.slots[slotId].enabled;
            db.set('welcomer', guildId, settings);
            return interaction.reply({ content: `<:TickYes:1562333941804040233> **Slot ${slotId}** is now **${settings.slots[slotId].enabled ? 'ENABLED' : 'DISABLED'}**.` });
        }

        if (subcommand === 'autodelete') {
            const slotId = getSlot();
            if (!slotId) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> Invalid slot ID. Use 1, 2, or 3.', flags: MessageFlags.Ephemeral });
            let time = null;
            try { time = interaction.options.getString('time'); } catch (e) { time = args?.slice(2).join(' '); }
            if (!time) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> Please provide a duration (e.g. 10s, 1m, or Off).', flags: MessageFlags.Ephemeral });

            settings.slots[slotId].autodelete = time;
            db.set('welcomer', guildId, settings);
            return interaction.reply({ content: `<:TickYes:1562333941804040233> **Slot ${slotId}** auto-delete set to: \`${time}\`.` });
        }

        if (subcommand === 'test') {
            const slotId = getSlot();
            if (!slotId) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> Invalid slot ID. Use 1, 2, or 3.', flags: MessageFlags.Ephemeral });
            const slot = settings.slots[slotId];
            const testMsg = WelcomerUI.buildMessage(interaction.member, interaction.guild, slot);
            const channel = interaction.guild.channels.cache.get(slot.channelId) || interaction.channel;
            const msg = await channel.send(testMsg).catch(() => { });

            if (msg && slot.autodelete) {
                const delay = parseDuration(slot.autodelete);
                if (delay) {
                    setTimeout(() => {
                        msg.delete().catch(() => { });
                    }, delay);
                }
            }
            return interaction.reply({ content: `🚀 **Test welcome ${slotId} dispatched.**`, flags: MessageFlags.Ephemeral });
        }

        if (subcommand === 'config') {
            let desc = `### 🛰️ Welcomer Overview\n\n`;
            for (const [id, slot] of Object.entries(settings.slots)) {
                desc += `**Slot ${id}:** ${slot.enabled ? '<:TickYes:1562333941804040233>' : '<:sym_crossCyan:1562333934954610749>'} | Type: \`${slot.type}\` | Channel: ${slot.channelId ? `<#${slot.channelId}>` : '`Not Set`'}\n`;
                if (slot.autodelete) desc += `-# Auto-delete: ${slot.autodelete}\n`;
            }
            desc += `\n**DM Welcome:** ${settings.dm.enabled ? '<:TickYes:1562333941804040233> Enabled' : '<:sym_crossCyan:1562333934954610749> Disabled'}\n`;
            desc += `**Goodbye:** ${settings.leave.enabled ? `<:TickYes:1562333941804040233> <#${settings.leave.channelId}>` : '<:sym_crossCyan:1562333934954610749> Disabled'}\n`;

            const embed = new EmbedBuilder().setTitle('📋 Welcomer Configuration').setColor('#f9c314').setDescription(desc);
            return interaction.reply({ embeds: [embed] });
        }

        if (subcommand === 'reset') {
            let target = null;
            try { target = interaction.options.getString('target'); } catch (e) { target = args?.[1]?.toLowerCase(); }
            if (target === 'all') {
                db.delete('welcomer', guildId);
                return interaction.reply({ content: '🗑️ **Welcomer configuration has been fully reset.**' });
            } else if (['1', '2', '3'].includes(target)) {
                settings.slots[target] = { enabled: false, type: 'None', channelId: null, data: {} };
                db.set('welcomer', guildId, settings);
                return interaction.reply({ content: `<:TickYes:1562333941804040233> **Slot ${target}** has been reset.` });
            } else {
                return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> Specify a slot (1, 2, 3) or "all".', flags: MessageFlags.Ephemeral });
            }
        }

        if (subcommand === 'dm') {
            settings.dm.enabled = !settings.dm.enabled;
            db.set('welcomer', guildId, settings);
            return interaction.reply({ content: `📩 **DM Welcome** is now **${settings.dm.enabled ? 'ENABLED' : 'DISABLED'}**.` });
        }

        if (subcommand === 'leave') {
            let channel = null;
            try { channel = interaction.options.getChannel('channel'); } catch (e) { channel = interaction.mentions.channels.first(); }
            if (!channel) return interaction.reply({ content: '<:sym_crossCyan:1562333934954610749> Please mention a valid text channel.', flags: MessageFlags.Ephemeral });

            settings.leave = settings.leave || {};
            settings.leave.enabled = true;
            settings.leave.channelId = channel.id;
            db.set('welcomer', guildId, settings);
            return interaction.reply({ content: `<:TickYes:1562333941804040233> **Goodbye messages** set to ${channel}.` });
        }
    }
};
