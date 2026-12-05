const { ContainerBuilder, TextDisplayBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, StringSelectMenuBuilder, UserSelectMenuBuilder, SeparatorBuilder, SeparatorSpacingSize, ChannelSelectMenuBuilder, ChannelType } = require('discord.js');
const AntiNuke = require('./antinuke');

function buildDashboardContainer(guild, settings) {
    const protections = settings.protections || {};
    const activeModules = Object.values(protections).filter(Boolean).length;
    const totalModules = Object.keys(protections).length;
    const enabled = Boolean(settings.enabled);
    const panic = Boolean(settings.panic);
    const recovery = Boolean(settings.recovery);
    const state = value => value
        ? '<:TickYes:1563044797965406290>'
        : '<:sym_crossCyan:1563044794920345720>';
    const arrow = '<:arrow:1563041208983494746>';
    const head = '<a:19:1562818753987739798>';
    const space = '<:Space:1562832839333126214>';
    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent('## <:antinuke:1562730550765158432>__SECURITY DASHBOARD__<:antinuke:1562730550765158432>'),
            new TextDisplayBuilder().setContent('-# <a:953907590004355103:1562832287928942733>__***manage your server\'s security system***__<a:953907590004355103:1562832287928942733>\n```diff\n+ Your Ultimate Security Choice\n+ Powered By Ferox Development\n```')
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(
            `### ${space}${space}${space}   ${head}__STASTICS__${head}\n` +
            `> \`\`Security Status  \`\` ${arrow}[\`${enabled ? 'ENABLED' : 'DISABLED'}\`](https://discord.gg/3HYkqmuVth) ${state(enabled)}\n` +
            `> \`\`Panicmode Status \`\` ${arrow}[\`${panic ? 'ENABLED' : 'DISABLED'}\`](https://discord.gg/3HYkqmuVth) ${state(panic)}\n` +
            `> \`\`Autorecovery     \`\` ${arrow}[\`${recovery ? 'ENABLED' : 'DISABLED'}\`](https://discord.gg/3HYkqmuVth) ${state(recovery)}\n` +
            `> \`\`Modules Enabled  \`\` ${arrow}[\`${activeModules}/${totalModules}\`](https://discord.gg/3HYkqmuVth) ${state(activeModules > 0)}\n` +
            `### ${space}${space}${space}${head}__PUNISHMENT__${head}\n` +
            `> \`\`Punishment       \`\` ${arrow} [\`${(settings.punishment || 'ban').toUpperCase()}\`](https://discord.gg/3HYkqmuVth) <:moderator:1562737904969584731>\n` +
            `### ${space}${space}${space}${head}__MODULES__${head}\n` +
            Object.entries(protections).map(([key, value]) => {
                const names = {
                    anti_ban: 'ANTIBAN', anti_unban: 'ANTIUNBAN', anti_kick: 'ANTIKICK', anti_bot: 'ANTIBOT',
                    channel_protection: 'CHANNEL SECURITY', role_protection: 'ROLE SECURITY', member_update: 'MEMBER UPDATE',
                    emoji_sticker: 'EMOJI / STICKER', guild_settings: 'SERVER SETTINGS', webhook_security: 'WEBHOOK SECURITY',
                    automod_protection: 'AUTOMOD SECURITY', guild_events: 'GUILD EVENTS', thread_protection: 'THREAD SECURITY',
                    invite_protection: 'INVITE SECURITY', everyone_ping: 'MASS PING', member_prune: 'MEMBER PRUNE'
                };
                return `> [**${names[key] || key.replace(/_/g, ' ').toUpperCase()}**](https://discord.gg/3HYkqmuVth) ${state(value)}`;
            }).join('\n')
        ))
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    builder.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(enabled ? 'antinuke_panel_disable' : 'antinuke_panel_enable').setLabel(enabled ? 'Disable' : 'Enable').setStyle(enabled ? ButtonStyle.Danger : ButtonStyle.Success),
            new ButtonBuilder().setCustomId(panic ? 'antinuke_panel_panic_off' : 'antinuke_panel_panic_on').setLabel(panic ? 'Disable PanicMode' : 'Enable PanicMode').setStyle(panic ? ButtonStyle.Secondary : ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('antinuke_panel_recovery').setLabel(`Recovery: ${recovery ? 'ON' : 'OFF'}`).setStyle(recovery ? ButtonStyle.Success : ButtonStyle.Secondary)
        ),
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('antinuke_panel_modules').setLabel('Modules').setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId('antinuke_panel_whitelist').setLabel('Whitelist').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('antinuke_panel_extraowners').setLabel('Extra Owners').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('antinuke_panel_logs').setLabel('Logs').setStyle(ButtonStyle.Secondary)
        ),
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('antinuke_panel_punishment').setLabel('Punishment Type').setStyle(ButtonStyle.Secondary)
        )
    );
    return builder;
}

function buildStatusContainer(guild, settings) {
    const protections = settings.protections || {};
    const active = Object.values(protections).filter(Boolean).length;
    const status = (value) => value ? '<:TickYes:1563044797965406290> **ENABLED**' : '<:sym_crossCyan:1563044794920345720> **DISABLED**';
    return new ContainerBuilder().addTextDisplayComponents(
        new TextDisplayBuilder().setContent('## <:antinuke:1562730550765158432> SECURITY STATUS'),
        new TextDisplayBuilder().setContent(`-# Live protection snapshot for **${guild.name}**\n\n**Global protection** · ${status(Boolean(settings.enabled))}\n**Panic mode** · ${status(Boolean(settings.panic))}\n**Auto-recovery** · ${status(Boolean(settings.recovery))}\n**Modules active** · \`${active}/${Object.keys(protections).length}\`\n**Punishment** · \`${(settings.punishment || 'ban').toUpperCase()}\`\n**Log channel** · ${settings.logChannel ? `<#${settings.logChannel}>` : '*Not configured*'}`)
    ).addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small)).addActionRowComponents(
        new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('antinuke_panel_back').setLabel('Open Dashboard').setStyle(ButtonStyle.Primary))
    );
}

function buildWhitelistContainer(guild, settings) {
    const AntiNuke = require('./antinuke');
    const allIds = Array.from(new Set([...(settings.whitelist || []), ...Object.keys(settings.whitelists || {})]));

    const whitelistList = allIds.length > 0 ? allIds.map(id => {
        const userPerms = AntiNuke.getWhitelistUser(guild.id, id);
        let label = 'Full Trust';
        if (userPerms) {
            const active = Object.keys(userPerms).filter(k => userPerms[k]).length;
            const total = Object.keys(settings.protections).length;
            if (active < total) label = `${active} Modules`;
        }
        return `<@${id}> — **${label}**`;
    }).join('\n') : '*No whitelisted users*';

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Whitelist Manager`),
            new TextDisplayBuilder().setContent(`Manage who bypasses antinuke checks.\n\n${whitelistList}`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    const selectMenu = new StringSelectMenuBuilder()
        .setCustomId('antinuke_whitelist_select_user')
        .setPlaceholder('Manage existing whitelisted users...')
        .addOptions(allIds.length > 0 ?
            allIds.map(id => {
                const member = guild.members.cache.get(id);
                const name = member?.displayName || id;
                return { label: name, value: id, description: `Manage permissions for ${name}` };
            }) :
            [{ label: 'No users', value: 'none' }]
        );

    const addUserMenu = new UserSelectMenuBuilder()
        .setCustomId('antinuke_whitelist_add_user')
        .setPlaceholder('Search & Add user to whitelist...');

    builder.addActionRowComponents(new ActionRowBuilder().addComponents(selectMenu));
    builder.addActionRowComponents(new ActionRowBuilder().addComponents(addUserMenu));
    builder.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('antinuke_panel_back').setLabel('Close & Return').setStyle(ButtonStyle.Danger)
        )
    );

    return builder;
}

function buildUserConfigContainer(userId, perms, isStandalone = false, isDisabled = false) {
    const crossOn = '<:wrong:1512089542457299124>'; // Replace with custom cross later
    const crossOff = '<:bot_wrong:1512089555396722939>'; // Placeholder for off state
    const checkOn = '<:Tick:1512090297226629200>'; // Replace with custom check later
    const checkOff = '<:tick:1512090066506350798>'; // Placeholder for off state

    const allPerms = [
        { label: 'Anti Ban', value: 'anti_ban' },
        { label: 'Anti Unban', value: 'anti_unban' },
        { label: 'Anti Kick', value: 'anti_kick' },
        { label: 'Anti Bot Add', value: 'anti_bot' },
        { label: 'Anti Channel Create', value: 'channel_protection' }, // Assuming mapped
        { label: 'Anti Channel Delete', value: 'channel_protection' }, // Mapped to general
        { label: 'Anti Channel Update', value: 'channel_protection' },
        { label: 'Anti Role Create', value: 'role_protection' },
        { label: 'Anti Role Delete', value: 'role_protection' },
        { label: 'Anti Role Update', value: 'role_protection' },
        { label: 'Anti Member Update', value: 'member_update' },
        { label: 'Anti Emoji/Sticker Create', value: 'emoji_sticker' },
        { label: 'Anti Emoji/Sticker Delete', value: 'emoji_sticker' },
        { label: 'Anti Emoji/Sticker Update', value: 'emoji_sticker' },
        { label: 'Anti Everyone/Here Ping', value: 'everyone_ping' },
        { label: 'Anti Role Ping', value: 'everyone_ping' },
        { label: 'Anti Guild Update', value: 'guild_settings' },
        { label: 'Anti Webhook Create', value: 'webhook_security' },
        { label: 'Anti Webhook Delete', value: 'webhook_security' },
        { label: 'Anti Webhook Update', value: 'webhook_security' }
    ];

    const uniquePermsForSelect = [
        { label: 'Anti Ban', value: 'anti_ban' },
        { label: 'Anti Unban', value: 'anti_unban' },
        { label: 'Anti Kick', value: 'anti_kick' },
        { label: 'Anti Bot Add', value: 'anti_bot' },
        { label: 'Channel Protection', value: 'channel_protection' },
        { label: 'Role Protection', value: 'role_protection' },
        { label: 'Member Update', value: 'member_update' },
        { label: 'Emoji/Sticker', value: 'emoji_sticker' },
        { label: 'Guild Settings', value: 'guild_settings' },
        { label: 'Webhook Security', value: 'webhook_security' },
        { label: 'AutoMod Protection', value: 'automod_protection' },
        { label: 'Guild Events', value: 'guild_events' },
        { label: 'Thread Protection', value: 'thread_protection' },
        { label: 'Invite Protection', value: 'invite_protection' },
        { label: 'Everyone/Role Ping', value: 'everyone_ping' },
        { label: 'Member Prune', value: 'member_prune' }
    ];

    const permsState = allPerms.map(p => {
        const hasPerm = perms[p.value];
        const cross = hasPerm ? crossOff : crossOn;
        const check = hasPerm ? checkOn : checkOff;
        return `${cross} ${check} : **${p.label}**`;
    }).join('\n');

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Whitelist Configuration for Current Server`),
            new TextDisplayBuilder().setContent(`${permsState}\n\n**Target:** <@${userId}>`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    const prefix = isStandalone ? 'wlcmd' : 'antinuke';

    const select = new StringSelectMenuBuilder()
        .setCustomId(`${prefix}_user_perm_toggle_${userId}`)
        .setPlaceholder('Choose Permissions to Grant')
        .setMinValues(0)
        .setMaxValues(uniquePermsForSelect.length)
        .addOptions(uniquePermsForSelect.map(p => ({
            label: p.label,
            value: p.value
            // Removed 'default' so it doesn't get "fat"
        })))
        .setDisabled(isDisabled);

    builder.addActionRowComponents(new ActionRowBuilder().addComponents(select));

    const hasAllPerms = Object.values(perms).every(Boolean);
    const mainBtn = new ButtonBuilder();
    if (hasAllPerms) {
        mainBtn.setCustomId(`${prefix}_user_clearall_${userId}`).setLabel('Clear All Permissions').setStyle(ButtonStyle.Danger).setDisabled(isDisabled);
    } else {
        mainBtn.setCustomId(`${prefix}_user_trustall_${userId}`).setLabel('Grant All Permissions').setStyle(ButtonStyle.Success).setDisabled(isDisabled);
    }

    const row2 = new ActionRowBuilder().addComponents(mainBtn);

    if (!isStandalone) {
        row2.addComponents(new ButtonBuilder().setCustomId('antinuke_panel_whitelist').setLabel('Back').setStyle(ButtonStyle.Secondary).setDisabled(isDisabled));
    }

    row2.addComponents(new ButtonBuilder().setCustomId(`${prefix}_user_remove_${userId}`).setLabel('Remove User').setStyle(ButtonStyle.Danger).setDisabled(isDisabled));

    builder.addActionRowComponents(row2);

    return builder;
}

function buildExtraOwnersContainer(guild, settings) {
    const extraOwners = settings.extraowners || [];
    const list = extraOwners.length > 0 ? extraOwners.map(id => `<@${id}>`).join('\n') : '*No extra owners*';

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Extra Owners`),
            new TextDisplayBuilder().setContent(`Extra owners fully bypass antinuke and can manage the bot.\n\n${list}`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    const select = new StringSelectMenuBuilder()
        .setCustomId('antinuke_extraowner_select')
        .setPlaceholder('Select an existing owner to remove or view...')
        .addOptions(extraOwners.length > 0 ?
            extraOwners.map(id => {
                const member = guild.members.cache.get(id);
                const name = member?.displayName || id;
                return { label: name, value: id };
            }) :
            [{ label: 'No users', value: 'none' }]
        );

    const addOwnerMenu = new UserSelectMenuBuilder()
        .setCustomId('antinuke_extraowner_add_user')
        .setPlaceholder('Search & Add extra owner...');

    builder.addActionRowComponents(new ActionRowBuilder().addComponents(select));
    builder.addActionRowComponents(new ActionRowBuilder().addComponents(addOwnerMenu));
    builder.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('antinuke_panel_back').setLabel('Back').setStyle(ButtonStyle.Secondary)
        )
    );

    return builder;
}

function buildModulesContainer(guild, settings) {
    const protections = settings.protections || {};
    const moduleList = Object.entries(protections)
        .map(([k, v]) => `${v ? '<:TickYes:1497176197879169145>' : '<:sym_crossCyan:1495411595856056480>'} : **${k.replace('anti_', '').replace(/_/g, ' ').toUpperCase()}**`)
        .join('\n');

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Module Configuration`),
            new TextDisplayBuilder().setContent(`Select the modules you want to **ENABLE**.\nUnselected modules will be disabled.`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(moduleList))
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    const select = new StringSelectMenuBuilder()
        .setCustomId('antinuke_toggle_select')
        .setPlaceholder('Select active modules...')
        .setMinValues(0)
        .setMaxValues(Object.keys(protections).length)
        .addOptions(Object.keys(protections).map(k => ({
            label: k.charAt(0).toUpperCase() + k.slice(1),
            value: k,
            default: protections[k]
        })));

    builder.addActionRowComponents(new ActionRowBuilder().addComponents(select));
    builder.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('antinuke_panel_back').setLabel('Back to Dashboard').setStyle(ButtonStyle.Secondary)
        )
    );

    return builder;
}

function buildLogsContainer(guild, settings) {
    const logChannel = settings.logChannel ? `<#${settings.logChannel}>` : '*Not configured*';

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Logging Configuration`),
            new TextDisplayBuilder().setContent(`CURRENT LOG CHANNEL · ${logChannel}\n\nSelect a channel below to receive real-time security alerts.`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    const channelSelect = new ChannelSelectMenuBuilder()
        .setCustomId('antinuke_log_channel_select')
        .setPlaceholder('Select a log channel...')
        .setChannelTypes([ChannelType.GuildText]);

    builder.addActionRowComponents(new ActionRowBuilder().addComponents(channelSelect));
    builder.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('antinuke_panel_back').setLabel('Back to Dashboard').setStyle(ButtonStyle.Secondary)
        )
    );

    return builder;
}

function buildExtraOwnerConfigContainer(guild, userId) {
    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Extra Owner — Profile Management`),
            new TextDisplayBuilder().setContent(`Target: <@${userId}>\n\n**Status · FULL BYPASS**\nExtra owners can manage all bot settings and bypass every security module. To revoke this access, use the button below.`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    builder.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`antinuke_extraowner_remove_btn_${userId}`).setLabel('Remove Extra Owner').setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('antinuke_panel_extraowners').setLabel('Back to List').setStyle(ButtonStyle.Secondary)
        )
    );

    return builder;
}

function buildPunishmentContainer(guild, settings) {
    const current = settings.punishment || 'ban';

    const builder = new ContainerBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Punishment Configuration`),
            new TextDisplayBuilder().setContent(`Select the action the bot should take when an unauthorized action is detected.\n\nCURRENT ACTION · **${current.toUpperCase()}**`)
        )
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small));

    const select = new StringSelectMenuBuilder()
        .setCustomId('antinuke_punishment_select')
        .setPlaceholder('Select reaction type...')
        .addOptions([
            { label: 'Ban Member', value: 'ban', description: 'Permanently bans the executor.', default: current === 'ban' },
            { label: 'Kick Member', value: 'kick', description: 'Kicks the executor from the server.', default: current === 'kick' },
            { label: 'Strip Roles', value: 'strip', description: 'Removes all roles from the executor.', default: current === 'strip' }
        ]);

    builder.addActionRowComponents(new ActionRowBuilder().addComponents(select));
    builder.addActionRowComponents(
        new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('antinuke_panel_back').setLabel('Back to Dashboard').setStyle(ButtonStyle.Secondary)
        )
    );

    return builder;
}

module.exports = {
    buildDashboardContainer,
    buildStatusContainer,
    buildWhitelistContainer,
    buildUserConfigContainer,
    buildExtraOwnersContainer,
    buildModulesContainer,
    buildLogsContainer,
    buildExtraOwnerConfigContainer,
    buildPunishmentContainer
};
