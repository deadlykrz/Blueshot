const { SlashCommandBuilder, PermissionFlagsBits, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');

module.exports = {
    data: new SlashCommandBuilder()
        .setName('testboost')
        .setDescription('Simulate a boost to test your boost announcements and DMs')
        .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),

    async execute(interaction) {
        if (!interaction.member.permissions.has(PermissionFlagsBits.ManageGuild)) {
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent('<:sym_crossCyan:1562333934954610749> **Access Denied**\nYou need `Manage Server` permission to use this command.'));
            return interaction.reply({ components: [err] });
        }

        const newMember = interaction.member;
        let sentChannel = false;
        let sentDM = false;

        // Simulate Channel Announcement
        const config = db.get('boost_config', newMember.guild.id, null);
        if (config && config.enabled !== false && config.channelId) {
            const channel = newMember.guild.channels.cache.get(config.channelId);
            if (channel) {
                const { replaceVars } = require('../utils/welcomerUI');
                
                let isJson = false;
                try {
                    const parsed = JSON.parse(config.message);
                    if (parsed && (parsed.embeds || parsed.content || parsed.components)) isJson = true;
                } catch(e) {}

                if (isJson) {
                    const parsed = JSON.parse(config.message);
                    let jsonStr = JSON.stringify(parsed);
                    jsonStr = replaceVars(jsonStr, newMember, newMember.guild);
                    const finalPayload = JSON.parse(jsonStr);
                    await channel.send(finalPayload).catch(() => {});
                } else {
                    const msg = replaceVars(config.message, newMember, newMember.guild);
                    const con = new ContainerBuilder().addTextDisplayComponents(
                        new TextDisplayBuilder().setContent(`## <a:Booster3:1562334094891679835> New Server Boost!`),
                        new TextDisplayBuilder().setContent(msg)
                    );
                    await channel.send({ components: [con], flags: MessageFlags.IsComponentsV2 }).catch(() => {});
                }
                sentChannel = true;
            }
        }

        // Simulate DM
        const dmConfig = db.get('boost_dm', newMember.guild.id, null);
        if (dmConfig && dmConfig.enabled !== false && dmConfig.message) {
            const { replaceVars } = require('../utils/welcomerUI');
            let isJson = false;
            try {
                const parsed = JSON.parse(dmConfig.message);
                if (parsed && (parsed.embeds || parsed.content || parsed.components)) isJson = true;
            } catch(e) {}

            if (isJson) {
                const parsed = JSON.parse(dmConfig.message);
                let jsonStr = JSON.stringify(parsed);
                jsonStr = replaceVars(jsonStr, newMember, newMember.guild);
                const finalPayload = JSON.parse(jsonStr);
                await newMember.send(finalPayload).catch(() => {});
            } else {
                const msg = replaceVars(dmConfig.message, newMember, newMember.guild);
                await newMember.send({ content: msg }).catch(() => {});
            }
            sentDM = true;
        }

        const resMsg = new ContainerBuilder().addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`### <a:Booster3:1562334094891679835> Boost Simulation Complete`),
            new TextDisplayBuilder().setContent(
                `The bot successfully simulated a boost for **${interaction.user.tag}**.\n\n` +
                `**Channel Announcement:** ${sentChannel ? '<:TickYes:1562333941804040233> Sent' : '<:sym_crossCyan:1562333934954610749> Not Configured'}\n` +
                `**Direct Message:** ${sentDM ? '<:TickYes:1562333941804040233> Sent' : '<:sym_crossCyan:1562333934954610749> Not Configured'}`
            )
        );

        return interaction.reply({ components: [resMsg], flags: MessageFlags.IsComponentsV2 });
    },
};
