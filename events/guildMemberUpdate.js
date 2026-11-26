const { Events, ContainerBuilder, TextDisplayBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');
const logger = require('../utils/logger');

module.exports = {
    name: Events.GuildMemberUpdate,
    async execute(oldMember, newMember) {

        // ── BOOST LOG ───────────────────────────────────────────────────────
        if (!oldMember.premiumSince && newMember.premiumSince) {
            // Boost announcement
            const config = db.get('boost_config', newMember.guild.id, null);
            if (config && config.enabled !== false && config.channelId) {
                const channel = newMember.guild.channels.cache.get(config.channelId);
                if (channel) {
                    const { replaceVars } = require('../utils/welcomerUI');
                    
                    let isJson = false;
                    try {
                        const parsed = JSON.parse(config.message);
                        if (parsed && (parsed.embeds || parsed.content)) isJson = true;
                    } catch(e) {}

                    if (isJson) {
                        const parsed = JSON.parse(config.message);
                        
                        // Deep replace vars in JSON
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
                }
            }

            // Boost DM
            const dmConfig = db.get('boost_dm', newMember.guild.id, null);
            if (dmConfig && dmConfig.enabled !== false && dmConfig.message) {
                const { replaceVars } = require('../utils/welcomerUI');
                let isJson = false;
                try {
                    const parsed = JSON.parse(dmConfig.message);
                    if (parsed && (parsed.embeds || parsed.content)) isJson = true;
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
            }

            // Member log
            await logger.log(
                newMember.guild,
                'member',
                '🚀 Server Boosted',
                `**User:** <@${newMember.id}> (\`${newMember.user.tag}\`)\n` +
                `**ID:** \`${newMember.id}\`\n` +
                `**Total Boosts:** \`${newMember.guild.premiumSubscriptionCount ?? 'N/A'}\``
            );
        }

        // ── UNBOOST LOGIC (Remove custom role) ──────────────────────────────
        if (oldMember.premiumSince && !newMember.premiumSince) {
            const customRoles = db.get('custom_boost_roles', newMember.guild.id, {});
            if (customRoles[newMember.id]) {
                const roleId = customRoles[newMember.id];
                const role = newMember.guild.roles.cache.get(roleId);
                if (role) {
                    await role.delete('User is no longer boosting the server').catch(() => {});
                }
                delete customRoles[newMember.id];
                db.set('custom_boost_roles', newMember.guild.id, customRoles);
            }
        }

        // ── NICKNAME LOG ────────────────────────────────────────────────────
        if (oldMember.nickname !== newMember.nickname) {
            await logger.log(
                newMember.guild,
                'member',
                '📝 Nickname Changed',
                `**User:** <@${newMember.id}> (\`${newMember.user.tag}\`)\n` +
                `**ID:** \`${newMember.id}\`\n` +
                `**Before:** ${oldMember.nickname ? `\`${oldMember.nickname}\`` : '*None*'}\n` +
                `**After:** ${newMember.nickname ? `\`${newMember.nickname}\`` : '*None*'}`
            );
        }

        // ── ROLE UPDATE LOG ─────────────────────────────────────────────────
        const addedRoles = newMember.roles.cache.filter(r => !oldMember.roles.cache.has(r.id));
        const removedRoles = oldMember.roles.cache.filter(r => !newMember.roles.cache.has(r.id));

        if (addedRoles.size > 0 || removedRoles.size > 0) {
            const addedStr   = addedRoles.size   > 0 ? addedRoles.map(r => `<@&${r.id}>`).join(', ')   : 'None';
            const removedStr = removedRoles.size  > 0 ? removedRoles.map(r => `<@&${r.id}>`).join(', ') : 'None';

            await logger.log(
                newMember.guild,
                'role',
                '🎭 Member Roles Updated',
                `**User:** <@${newMember.id}> (\`${newMember.user.tag}\`)\n` +
                `**ID:** \`${newMember.id}\`\n` +
                `**Added:** ${addedStr}\n` +
                `**Removed:** ${removedStr}`
            );
        }
    },
};
