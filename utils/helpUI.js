const {
    ContainerBuilder,
    TextDisplayBuilder,
    ButtonBuilder,
    ButtonStyle,
    SeparatorBuilder,
    SeparatorSpacingSize,
    StringSelectMenuBuilder,
    ActionRowBuilder,
    ThumbnailBuilder,
    SectionBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder
} = require('discord.js');

require('dotenv').config();

const categories = {
    'Antibot': [
        'antibot help',
        'antibot add',
        'antibot remove',
        'antibot list'
    ],
    'Antinuke': [
        'antinuke panel',
        'antinuke help',
        'extraowner',
        'extraowner add',
        'extraowner remove',
        'multiwhitelist',
        'whitelist',
        'whitelist add',
        'whitelist remove',
        'whitelist list'
    ],
    'Automod': [
        'antighostping',
        'automod',
        'automodwhitelist',
        'autoresponder',
        'autoresponder add',
        'autoresponder remove',
        'autoresponder list'
    ],
    'Boost': [
        'boost help',
        'setboost',
        'unsetboost',
        'boosterlist',
        'boostcount',
        'boostrole',
        'boostdm',
        'boostautoname',
        'testboost'
    ],
    'Developer': [
        'eval',
        'reboot',
        'serverleave',
        'serverwl',
        'noprefix',
        'noprefix status',
        'noprefix add',
        'noprefix remove',
        'noprefix list',
        'node',
        'node status',
        'node retry',
        'node add',
        'node remove',
        'node switch',
        'backup',
        'team',
        'team panel',
        'team add',
        'team remove',
        'broadcastdm',
        'testdm',
        'testunban'
    ],

    'Giveaway': [
        'giveaway',
        'giveaway start',
        'giveaway end',
        'giveaway reroll',
        'giveaway list',
        'giveaway delete'
    ],
    'Invite Tracker': [
        'invites', 'inviter', 'invited', 'inviteinfo', 'addinvites', 'removeinvites', 'clearinvites', 'leaderboard', 'resetmyinvites',
        'setjoinchannel', 'unsetwelcomechannel', 'setleavechannel', 'unsetleavechannel', 'variables'
    ],
    'Logging': [
        'logging',
        'logging setup',
        'logging set',
        'logging disable',
        'logging disableall',
        'logging status'
    ],
    'Moderation': [
        'autoreact',
        'autoreact add',
        'autoreact trigger',
        'autoreact remove',
        'autoreact list',
        'ban',
        'chatban',
        'chatunban',
        'clear',
        'hide',
        'hideall',
        'ignore',
        'kick',
        'list',
        'lock',
        'lockall',
        'mediachannel',
        'nick',
        'nuke',
        'purge',
        'setprefix',
        'softban',
        'unban',
        'unbanall',
        'unhide',
        'unhideall',
        'unlock',
        'unlockall',
        'timeout',
        'untimeout',
        'warn',
        'autonick',
        'reactionrole'
    ],
    'Music': ['autoplay', 'dislike', 'filters', 'history', 'join', 'leave', 'like', 'liked', 'loop', 'lyrics', 'nowplaying', 'pause', 'play', 'playliked', 'queue', 'removetrack', 'resume', 'search', 'shuffle', 'similar', 'skip', 'source', 'volume'],
    'Premium': [
        'premium',
        'premium status',
        'premium add',
        'premium remove',
        'premium activate',
        'premium revoke',
        'botsetup',
        'setprofile',
        'prime',
        'createembed'
    ],
    'Role': [
        'role',
        'role panel',
        'role add',
        'role remove',
        'autorole',
        'roleicon',
        'roleinfo',
        'roleall'
    ],
    'Roleplay': [
        'roleplay', 'cuddle', 'hug', 'kiss', 'feed', 'poke', 'slap', 'tickle', 'pat', 'shoot', 'bite',
        'lurk', 'punch', 'highfive', 'wave', 'peck', 'sleep', 'wink', 'dance', 'yawn',
        'nom', 'yeet', 'blush', 'think', 'bored', 'stare', 'nod', 'handhold', 'smug',
        'cute', 'joke', 'ass', 'toys', 'yuri', 'boobs', 'pussy', 'futa', 'neko', 'feet', 'cum', 'blowjob',
        'boobjob', 'handjob', 'pussylick', 'whip', 'bdsm', 'fuck', 'spank', 'nutkick',
        'dih', 'gay', 'lesbian', 'retarded', 'trans', 'hot', 'kill', 'stab'
    ],
    'Ticket': ['ticket setup'],
    'Utility': [
        'afk', 'avatar', 'banner', 'botinfo', 'calculator', 'editsnipe', 'emojilist', 'help', 'invite', 'membercount',
        'ping', 'presence', 'privacy', 'profile', 'report', 'serverbanner',
        'servericon', 'serverinfo', 'setboost', 'stats', 'status', 'steal', 'stealall', 'suggest', 'support', 'uptime',
        'userinfo', 'vote', 'boosterlist', 'snipe', 'ytverify'
    ],
    'Voice': ['vckick', 'vcmute', 'vcunmute', 'vcdeafen', 'vcundeafen', 'vcmove', 'vclock', 'vcunlock'],
    'Welcomer': [
        'greet',
        'greet setup',
        'greet channel',
        'greet status',
        'greet autodelete',
        'greet test',
        'greet config',
        'greet reset',
        'greet dm',
        'greet leave',
        'greet help'
    ]
};

const categoryEmojis = {
    'Antibot': '<:bots:1510248833798508615>',
    'Antinuke': '<:antinuke:1495002953520517150>',
    'Automod': '<:automod:1495003510952034448>',
    'Boost': '<a:Booster3:1510156190951149578>',
    'Developer': '<a:cyanbadge:1495409542576472157>',
    'Giveaway': '<:Sensai_Giveaway:1495401586518917273>',
    'Invite Tracker': '<:Invite:1506639808376733817>',
    'Logging': '<:logging:1506667138067206214>',
    'Moderation': '<:moderation:1495016390858506373>',
    'Music': '<:Music:1495004280686379110>',
    'Premium': '<:premium:1495011669792002189>',
    'Role': '<:Zeta_roles:1495654406811549747>',
    'Roleplay': '<:Zeta_games:1499280463225684048>',
    'Ticket': '<:anxTicket:1495402570209034350>',
    'Utility': '<:utility:1495013493815119922>',
    'Voice': '<:Voice:1497324633446289419>',
    'Welcomer': '<:Welcome:1495012063368446104>'

};

const CORE_MODULES = ['Antinuke', 'Automod', 'Antibot', 'Boost', 'Giveaway', 'Logging', 'Welcomer', 'Ticket'];
const EXTRA_MODULES = ['Invite Tracker', 'Moderation', 'Music', 'Premium', 'Role', 'Roleplay', 'Utility', 'Voice'];

function buildCategorySelect(customId, placeholder, names) {
    const activeCategories = names.filter(name => categories[name]);
    return new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId(customId)
            .setPlaceholder(placeholder)
            .addOptions(activeCategories.map(cat => ({
                label: cat,
                value: `help_cat_${cat.toLowerCase().replace(/\\s+/g, '_')}`,
                description: `Explore ${cat} commands`,
                emoji: categoryEmojis[cat] || '❓'
            })))
    );
}

function buildHelpGallery(url) {
    return new MediaGalleryBuilder().addItems(
        new MediaGalleryItemBuilder().setURL(url)
    );
}

function buildFooterButtons(client) {
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setLabel('Invite').setURL(`https://discord.com/api/oauth2/authorize?client_id=${client?.user?.id || '123'}&permissions=8&scope=bot%20applications.commands`).setStyle(ButtonStyle.Link),
        new ButtonBuilder().setLabel('Support Server').setURL('https://discord.gg/3HYkqmuVth').setStyle(ButtonStyle.Link),
        new ButtonBuilder().setLabel('Dashboard').setURL('http://us-2.galactichosting.net:10118/').setStyle(ButtonStyle.Link)

    );
}

function buildHomeContainer(guildId, client = null) {
    const db = require('./database');
    const botSettings = db.get('bot_settings', guildId, { prefixes: [process.env.PREFIX || '?'] });
    const prefix = (botSettings.prefixes || [process.env.PREFIX || '?'])[0];
    const totalCommands = Object.values(categories).reduce((acc, curr) => acc + curr.length, 0);
    const invite = 'https://discord.gg/3HYkqmuVth';
    const coreLines = [
        ['Antinuke', '<:antinuke:1562730550765158432>', 'Security'],
        ['Automod', '<:automod:1562730552270921749>', 'Automod'],
        ['Antibot', '<:antibot:1562740960969097297>', 'Antibot'],
        ['Boost', '<:boost:1562739817966469120>', 'Boost'],
        ['Giveaway', '<:Sensai_Giveaway:1562730557115469895>', 'Giveaway'],
        ['Logging', '<:logging:1562730560604872724>', 'Logging'],
        ['Welcomer', '<:Welcome:1562730581937360969>', 'Welcomer'],
        ['Ticket', '<:anxTicket:1562730575348109325>', 'Ticket']
    ];
    const extraLines = [
        ['Invite Tracker', '<:invite:1562738363747012658>', 'Tracker'],
        ['Moderation', '<:moderator:1562737904969584731>', 'Moderation'],
        ['Music', '<:Music:1562730566007263282>', 'Music'],
        ['Premium', '<:premium:1562732444770115656>', 'Premium'],
        ['Role', '<:role:1562736437311307786>', 'Role'],
        ['Roleplay', '<:game:1562734423013720124>', 'Roleplay'],
        ['Utility', '<:utility:1562730577432678451>', 'Utility'],
        ['Voice', '<:Voice:1562730579785416744>', 'Voice']
    ];
    const lines = arr => arr.map(([, emoji, label]) => `> ${emoji}\`:\` \`\`${label.padEnd(10, ' ')}\`\``).join('\n');

    const content =
        `# Hey,im blueshot <:blueshot:1562816694961831956>\n` +
        `-# <a:slash:1562818621087027253> __***your ultimate multi-purpose bot***__ <a:slash:1562818621087027253>\n` +
        `<a:dot:1562742588635611167> **[Current Prefix     ](${invite})**\`:\`[__**${prefix}**__](${invite})\n` +
        `<a:dot:1562742588635611167> **[Current Ping        ](${invite})**\`:\`[__**13ms**__](${invite})\n` +
        `<a:dot:1562742588635611167> **[Total Commands]( ${invite})**\`:\`[__**${totalCommands}**__](${invite})\n` +
        '```diff\n+ Powered By Ferox Development \n+ Created For Performance \n```\n' +
        `### <a:19:1562818753987739798>__𝐂𝐎𝐑𝐄 𝐌𝐎𝐃𝐔𝐋𝐄𝐒__<a:19:1562818753987739798>\n` +
        `${lines(coreLines)}\n` +
        `### <a:19:1562818753987739798>__𝐄𝐗𝐓𝐑𝐀 𝐌𝐎𝐃𝐔𝐋𝐄𝐒__<a:19:1562818753987739798>\n` +
        `${lines(extraLines)}\n` +
        `### <a:953907590004355103:1562832287928942733> __PRO TIP__ <a:953907590004355103:1562832287928942733>\n` +
        `<:Space:1562832839333126214><:right:1562832661670797452> __***Explore blueshot <a:pro:1562814846733652068>***__\n` +
        `-# __**Browse My modules In the dropdown below**__`;

    const homeGallery = 'https://cdn.discordapp.com/attachments/1562730459400503367/1562765733320990821/857437470_4252237875066638_5585660235021201689_n.gif?ex=6adb2e81&is=6ad9dd01&hm=64f8d0e7de73dfb4042cdc9071296ad21a9137fe7d4bd5c6f0f59c8864da45e2&';
    return new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(content))
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addMediaGalleryComponents(buildHelpGallery(homeGallery))
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(buildCategorySelect('help_category_select_core', 'Select Core Modules', CORE_MODULES))
        .addActionRowComponents(buildCategorySelect('help_category_select_extra', 'Select Extra Modules', EXTRA_MODULES))
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(buildFooterButtons(client));
}

function buildCategoryContainer(category, primaryPrefix, client = null, page = 0, user = null, guildId = null) {
    const prefix = primaryPrefix || '?';
    const normalizedCategory = String(category).replace(/_/g, ' ');
    const categoryTitle = Object.keys(categories).find(c => c.toLowerCase() === normalizedCategory.toLowerCase()) || normalizedCategory;
    const cmds = categories[categoryTitle] || [];
    const sortedCmds = [...cmds].sort();

    const pageSize = 7;
    const totalPages = Math.ceil(sortedCmds.length / pageSize);
    const start = page * pageSize;
    const end = start + pageSize;
    const pageCmds = sortedCmds.slice(start, end);

    const cmdList = pageCmds.map(c => {
        let cmdName = c;
        let cmdHeader = '';
        let desc = '';

        if (c.startsWith('node') || c === 'node') {
            cmdName = 'lavalink';
            if (c === 'node') {
                cmdHeader = `\`${prefix}node\``;
                desc = 'Manage Lavalink nodes (Dev only)';
            } else if (c.endsWith(' status')) {
                cmdHeader = `\`${prefix}node status\``;
                desc = 'View Lavalink node status (Dev only)';
            } else if (c.endsWith(' retry')) {
                cmdHeader = `\`${prefix}node retry\``;
                desc = 'Retry connecting to disconnected nodes (Dev only)';
            } else if (c.endsWith(' add')) {
                cmdHeader = `\`${prefix}node add\``;
                desc = 'Add a new Lavalink node (Dev only)';
            } else if (c.endsWith(' remove')) {
                cmdHeader = `\`${prefix}node remove\``;
                desc = 'Remove a custom Lavalink node (Dev only)';
            } else if (c.endsWith(' switch')) {
                cmdHeader = `\`${prefix}node switch\``;
                desc = 'Route current guild to a different node (Dev only)';
            }
        } else if (c.startsWith('noprefix') || c === 'noprefix') {
            cmdName = 'noprefix';
            if (c === 'noprefix') {
                cmdHeader = `\`${prefix}noprefix\``;
                desc = 'Manage No-Prefix authorization (Dev only)';
            } else if (c.endsWith(' status')) {
                cmdHeader = `\`${prefix}noprefix status\``;
                desc = 'Check your No-Prefix status';
            } else if (c.endsWith(' add')) {
                cmdHeader = `\`${prefix}noprefix add\``;
                desc = 'Grant No-Prefix bypass (Dev only)';
            } else if (c.endsWith(' remove')) {
                cmdHeader = `\`${prefix}noprefix remove\``;
                desc = 'Revoke No-Prefix bypass (Dev only)';
            } else if (c.endsWith(' list')) {
                cmdHeader = `\`${prefix}noprefix list\``;
                desc = 'List all authorized No-Prefix users';
            }
        } else if (c.startsWith('team') || c === 'team') {
            cmdName = 'team';
            if (c === 'team') {
                cmdHeader = `\`${prefix}team\``;
                desc = 'Manage the bot authority registry (Dev only)';
            } else if (c.endsWith(' panel')) {
                cmdHeader = `\`${prefix}team panel\``;
                desc = 'Open the interactive team registry (Dev only)';
            } else if (c.endsWith(' add')) {
                cmdHeader = `\`${prefix}team add\``;
                desc = 'Grant staff ranks and clearance (Dev only)';
            } else if (c.endsWith(' remove')) {
                cmdHeader = `\`${prefix}team remove\``;
                desc = 'Revoke staff ranks and demote member (Dev only)';
            }
        } else if (c === 'backup') {
            cmdName = 'backup';
            cmdHeader = `\`${prefix}backup\``;
            desc = 'Create a secure zip archive of bot source code (Owner only)';
        } else if (c.startsWith('autoresponder') || c.startsWith('ar')) {
            cmdName = 'autoresponder';
            if (c === 'autoresponder' || c === 'ar') {
                cmdHeader = `\`${prefix}autoresponder\` (\`ar\`)`;
                desc = 'Configure server autoresponders (Unified Dashboard)';
            } else if (c.endsWith(' add')) {
                cmdHeader = `\`${prefix}autoresponder add\` (\`ar add\`)`;
                desc = 'Add a new autoresponder trigger and response';
            } else if (c.endsWith(' remove')) {
                cmdHeader = `\`${prefix}autoresponder remove\` (\`ar remove\`)`;
                desc = 'Remove an existing autoresponder trigger';
            } else if (c.endsWith(' list')) {
                cmdHeader = `\`${prefix}autoresponder list\` (\`ar list\`)`;
                desc = 'List all configured autoresponders in the server';
            }
        } else if (c.startsWith('autoreact ') || c === 'autoreact') {
            cmdName = 'autoreact';
            if (c === 'autoreact') {
                cmdHeader = `\`${prefix}autoreact\``;
                desc = 'Configure automatic reactions for channels or specific words';
            } else if (c === 'autoreact add') {
                cmdHeader = `\`${prefix}autoreact add\``;
                desc = 'Add an emoji to react to every message in a channel';
            } else if (c === 'autoreact trigger') {
                cmdHeader = `\`${prefix}autoreact trigger\``;
                desc = 'Add an emoji to react when a specific word is detected';
            } else if (c === 'autoreact remove') {
                cmdHeader = `\`${prefix}autoreact remove\``;
                desc = 'Remove an autoreact configuration';
            } else if (c === 'autoreact list') {
                cmdHeader = `\`${prefix}autoreact list\``;
                desc = 'List all configured autoreacts';
            }
        } else if (c.startsWith('whitelist') || c.startsWith('wl')) {
            cmdName = 'whitelist';
            if (c === 'whitelist' || c === 'wl') {
                cmdHeader = `\`${prefix}whitelist\` (\`wl\`)`;
                desc = 'Manage whitelisted users (Bypass Antinuke)';
            } else if (c.endsWith(' add')) {
                cmdHeader = `\`${prefix}whitelist add\` (\`wl add\`)`;
                desc = 'Add a user to the Antinuke whitelist';
            } else if (c.endsWith(' remove')) {
                cmdHeader = `\`${prefix}whitelist remove\` (\`wl remove\`)`;
                desc = 'Remove a user from the Antinuke whitelist';
            } else if (c.endsWith(' list')) {
                cmdHeader = `\`${prefix}whitelist list\` (\`wl list\`)`;
                desc = 'View all whitelisted members';
            }
        } else if (c.startsWith('antinuke')) {
            cmdName = 'antinuke';
            if (c.endsWith(' panel')) {
                cmdHeader = `\`${prefix}antinuke panel\``;
                desc = 'Open the Security Configuration Dashboard';
            } else if (c.endsWith(' help')) {
                cmdHeader = `\`${prefix}antinuke help\``;
                desc = 'View all available Antinuke prefix commands';
            }
        } else if (c.startsWith('extraowner') || c.startsWith('eo')) {
            cmdName = 'extraowner';
            if (c === 'extraowner' || c === 'eo') {
                cmdHeader = `\`${prefix}extraowner\` (\`eo\`)`;
                desc = 'Manage extra owners for Antinuke bypass';
            } else if (c.endsWith(' add')) {
                cmdHeader = `\`${prefix}extraowner add\` (\`eo add\`)`;
                desc = 'Register an extra owner';
            } else if (c.endsWith(' remove')) {
                cmdHeader = `\`${prefix}extraowner remove\` (\`eo remove\`)`;
                desc = 'Remove an extra owner';
            }
        } else if (c.startsWith('multiwhitelist') || c === 'mwl') {
            cmdName = 'multiwhitelist';
            cmdHeader = `\`${prefix}multiwhitelist\` (\`mwl\`)`;
            desc = 'Whitelist multiple users at once';
        } else if (c.startsWith('giveaway') || (c.startsWith('g') && !c.startsWith('greet'))) {
            cmdName = 'giveaway';
            if (c === 'giveaway') {
                cmdHeader = `\`${prefix}giveaway\``;
                desc = 'Manage server giveaways';
            } else if (c.endsWith(' start') || c === 'gstart') {
                cmdHeader = `\`${prefix}giveaway start\` (\`gstart\`)`;
                desc = 'Start a new giveaway in the channel';
            } else if (c.endsWith(' end') || c === 'gend') {
                cmdHeader = `\`${prefix}giveaway end\` (\`gend\`)`;
                desc = 'End an active giveaway early';
            } else if (c.endsWith(' reroll') || c === 'greroll') {
                cmdHeader = `\`${prefix}giveaway reroll\` (\`greroll\`)`;
                desc = 'Pick a new winner for a giveaway';
            } else if (c.endsWith(' list') || c === 'glist') {
                cmdHeader = `\`${prefix}giveaway list\` (\`glist\`)`;
                desc = 'List all active giveaways in the server';
            } else if (c.endsWith(' delete') || c === 'gdelete') {
                cmdHeader = `\`${prefix}giveaway delete\` (\`gdelete\`)`;
                desc = 'Delete a giveaway without picking winners';
            }
        } else if (c.startsWith('premium') || c === 'premium') {
            cmdName = 'premium';
            if (c === 'premium') {
                cmdHeader = `\`${prefix}premium\` (\`pad\`, \`padd\`, \`prem\`)`;
                desc = 'Configure The Blueshot subscription (Dev only)';
            } else if (c.endsWith(' status')) {
                cmdHeader = `\`${prefix}premium status\``;
                desc = 'Check premium subscription status';
            } else if (c.endsWith(' add')) {
                cmdHeader = `\`${prefix}premium add\``;
                desc = 'Grant premium access to a user (Dev only)';
            } else if (c.endsWith(' remove')) {
                cmdHeader = `\`${prefix}premium remove\``;
                desc = 'Revoke premium access from a user (Dev only)';
            } else if (c.endsWith(' activate')) {
                cmdHeader = `\`${prefix}premium activate\``;
                desc = 'Activate premium subscription for a server (Dev only)';
            } else if (c.endsWith(' revoke')) {
                cmdHeader = `\`${prefix}premium revoke\``;
                desc = 'Revoke premium subscription from a server (Dev only)';
            }
        } else if (c.startsWith('role ') || c === 'role') {
            cmdName = 'role';
            if (c === 'role') {
                cmdHeader = `\`${prefix}role\``;
                desc = 'High-performance role management for server administrators';
            } else if (c.endsWith(' panel')) {
                cmdHeader = `\`${prefix}role panel\``;
                desc = 'Open the interactive role dashboard';
            } else if (c.endsWith(' add')) {
                cmdHeader = `\`${prefix}role add\``;
                desc = 'Add a role to a user';
            } else if (c.endsWith(' remove')) {
                cmdHeader = `\`${prefix}role remove\``;
                desc = 'Remove a role from a user';
            }
        } else if (c.startsWith('greet') || c === 'greet') {
            cmdName = 'greet';
            if (c === 'greet') {
                cmdHeader = `\`${prefix}greet\``;
                desc = 'Configure welcomer and goodbye settings';
            } else if (c.endsWith(' setup')) {
                cmdHeader = `\`${prefix}greet setup\``;
                desc = 'Configure greetings via an interactive dashboard';
            } else if (c.endsWith(' channel')) {
                cmdHeader = `\`${prefix}greet channel\``;
                desc = 'Set welcome channel for a specific slot';
            } else if (c.endsWith(' status')) {
                cmdHeader = `\`${prefix}greet status\``;
                desc = 'Toggle slot on/off';
            } else if (c.endsWith(' autodelete')) {
                cmdHeader = `\`${prefix}greet autodelete\``;
                desc = 'Configure auto-deletion timer for welcome messages';
            } else if (c.endsWith(' test')) {
                cmdHeader = `\`${prefix}greet test\``;
                desc = 'Send a test welcome message';
            } else if (c.endsWith(' config')) {
                cmdHeader = `\`${prefix}greet config\``;
                desc = 'View current greeting configuration';
            } else if (c.endsWith(' reset')) {
                cmdHeader = `\`${prefix}greet reset\``;
                desc = 'Reset slot or all configurations';
            } else if (c.endsWith(' dm')) {
                cmdHeader = `\`${prefix}greet dm\``;
                desc = 'Toggle direct message (DM) welcome on or off';
            } else if (c.endsWith(' leave')) {
                cmdHeader = `\`${prefix}greet leave\``;
                desc = 'Set channel for goodbye/leave logs';
            } else if (c.endsWith(' help')) {
                cmdHeader = `\`${prefix}greet help\``;
                desc = 'Display help information for the welcome system';
            }
        } else if (c.startsWith('logging') || c === 'logging') {
            cmdName = 'logging';
            if (c === 'logging') {
                cmdHeader = `\`${prefix}logging\``;
                desc = 'Manage all server logging channels and configuration';
            } else if (c === 'logging setup') {
                cmdHeader = `\`${prefix}logging setup\``;
                desc = 'Auto-create a private Logging category with all 7 log channels';
            } else if (c === 'logging set') {
                cmdHeader = `\`${prefix}logging set\``;
                desc = 'Assign an existing channel to a log type (server/mod/member/message/voice/role/channel)';
            } else if (c === 'logging disable') {
                cmdHeader = `\`${prefix}logging disable\``;
                desc = 'Disable logging for a specific log type';
            } else if (c === 'logging disableall') {
                cmdHeader = `\`${prefix}logging disableall\``;
                desc = 'Disable all logging in this server';
            } else if (c === 'logging status') {
                cmdHeader = `\`${prefix}logging status\``;
                desc = 'View all current logging channel configurations';
            }
        } else if (c === 'avatar') {
            cmdHeader = `\`${prefix}avatar\` (\`av\`)`;
            desc = 'View a user\'s avatar';
        } else if (c === 'editsnipe') {
            cmdHeader = `\`${prefix}editsnipe\` (\`esnipe\`)`;
            desc = 'View the last edited message in this channel';
        } else if (c === 'support') {
            cmdHeader = `\`${prefix}support\``;
            desc = 'Get the link for the support server';
        } else if (c === 'banner') {
            cmdHeader = `\`${prefix}banner\` (\`bn\`)`;
            desc = 'View a user\'s banner';
        } else if (c === 'profile') {
            cmdHeader = `\`${prefix}profile\` (\`ui\`, \`pr\`, \`userinfo\`)`;
            desc = 'View a user\'s complete profile card';
        } else if (c === 'serverinfo') {
            cmdHeader = `\`${prefix}serverinfo\` (\`si\`)`;
            desc = 'Get detailed information about this server';
        } else if (c === 'servericon') {
            cmdHeader = `\`${prefix}servericon\` (\`sicon\`)`;
            desc = 'Get this server\'s icon';
        } else if (c === 'botinfo') {
            cmdHeader = `\`${prefix}botinfo\` (\`bi\`)`;
            desc = 'Get detailed information about the bot';
        } else if (c === 'invite') {
            cmdHeader = `\`${prefix}invite\` (\`inv\`)`;
            desc = 'Get the bot\'s invite links';
        } else if (c === 'serverbanner') {
            cmdHeader = `\`${prefix}serverbanner\` (\`sbanner\`)`;
            desc = 'Get this server\'s banner image';
        } else if (c === 'suggest') {
            cmdHeader = `\`${prefix}suggest\` (\`sm\`)`;
            desc = 'Submit a suggestion for this server';
        } else if (c === 'ytverify') {
            cmdHeader = `\`${prefix}ytverify\` (\`verify\`, \`ytv\`)`;
            desc = 'Verify your YouTube channel integration';
        } else if (c === 'reboot') {
            cmdHeader = `\`${prefix}reboot\` (\`restart\`)`;
            desc = 'Restart the bot (Dev only)';
        } else if (c === 'serverleave') {
            cmdHeader = `\`${prefix}serverleave\` (\`sle\`)`;
            desc = 'Leave a server (Dev only)';
        } else if (c === 'broadcastdm') {
            cmdHeader = `\`${prefix}broadcastdm\``;
            desc = 'Broadcast a direct message to all users (Dev only)';
        } else if (c === 'testdm') {
            cmdHeader = `\`${prefix}testdm\``;
            desc = 'Test the DM broadcast functionality (Dev only)';
        } else if (c === 'testunban') {
            cmdHeader = `\`${prefix}testunban\``;
            desc = 'Test the mass unban functionality (Dev only)';
        } else if (c === 'autoplay') {
            cmdHeader = `\`${prefix}autoplay\` (\`ap\`)`;
            desc = 'Toggle music autoplay on or off';
        } else if (c === 'join') {
            cmdHeader = `\`${prefix}join\` (\`j\`)`;
            desc = 'Make the bot join your voice channel';
        } else if (c === 'leave') {
            cmdHeader = `\`${prefix}leave\` (\`dc\`, \`stop\`)`;
            desc = 'Make the bot leave the voice channel';
        } else if (c === 'play') {
            cmdHeader = `\`${prefix}play\` (\`p\`)`;
            desc = 'Play music from Spotify/YouTube/SoundCloud';
        } else if (c === 'queue') {
            cmdHeader = `\`${prefix}queue\` (\`q\`)`;
            desc = 'View the current music queue';
        } else if (c === 'removetrack') {
            cmdHeader = `\`${prefix}removetrack\` (\`rt\`)`;
            desc = 'Remove a specific song from the queue';
        } else if (c === 'resume') {
            cmdHeader = `\`${prefix}resume\` (\`rs\`)`;
            desc = 'Resume paused music playback';
        } else if (c === 'skip') {
            cmdHeader = `\`${prefix}skip\` (\`s\`)`;
            desc = 'Skip the currently playing song';
        } else if (c === 'volume') {
            cmdHeader = `\`${prefix}volume\` (\`vol\`)`;
            desc = 'Adjust the music playback volume';
        } else if (c === 'nowplaying') {
            cmdHeader = `\`${prefix}nowplaying\` (\`nop\`)`;
            desc = 'Show the currently playing track';
        } else if (c === 'ban') {
            cmdHeader = `\`${prefix}ban\` (\`fuckban\`)`;
            desc = 'Ban a user from the server';
        } else if (c === 'unban') {
            cmdHeader = `\`${prefix}unban\` (\`unfuckban\`)`;
            desc = 'Unban a user from the server';
        } else if (c === 'clear') {
            cmdHeader = `\`${prefix}clear\` (\`clean\`, \`cl\`, \`purge\`)`;
            desc = 'Purge messages from the current channel';
        } else if (c === 'nick') {
            cmdHeader = `\`${prefix}nick\` (\`nickall\`, \`nickresetall\`)`;
            desc = 'Change a user\'s nickname';
        } else if (c === 'setprefix') {
            cmdHeader = `\`${prefix}setprefix\` (\`prefix\`)`;
            desc = 'Change the prefix for this server';
        } else if (c === 'timeout') {
            cmdHeader = `\`${prefix}timeout\` (\`stfu\`, \`chup\`, \`tm\`, \`mute\`)`;
            desc = 'Timeout a user in the server';
        } else if (c === 'untimeout') {
            cmdHeader = `\`${prefix}untimeout\` (\`unstfu\`, \`unchup\`, \`unmute\`)`;
            desc = 'Remove timeout from a user';
        } else if (c === 'reactionrole') {
            cmdHeader = `\`${prefix}reactionrole\` (\`rr\`, \`rrcreate\`)`;
            desc = 'Configure reaction roles';
        } else if (c === 'roleall') {
            cmdHeader = `\`${prefix}roleall\``;
            desc = 'Assign a role to all members in the server';
        } else if (c === 'membercount') {
            cmdHeader = `\`${prefix}membercount\` (\`mc\`)`;
            desc = 'Show the member count of the server';
        } else if (c.startsWith('boost')) {
            cmdName = 'boost';
            if (c === 'boost help') {
                cmdHeader = `\`${prefix}boost help\``;
                desc = 'Show all server boost prefix commands';
            } else {
                const cmd = client?.commands?.get(c);
                desc = cmd?.data?.description || 'Manage server boosts';
                cmdHeader = `\`${prefix}${c}\``;
            }
        } else if (categoryTitle === 'Voice') {
            const baseMap = {
                'vckick': ['vck', 'Kick a member from voice channel'],
                'vcmute': ['vcm', 'Mute a member in voice channel'],
                'vcunmute': ['vcu', 'Unmute a member in voice channel'],
                'vcdeafen': ['vcd', 'Deafen a member in voice channel'],
                'vcundeafen': ['vcud', 'Undeafen a member in voice channel'],
                'vcmove': ['vcmv', 'Move a member to another voice channel'],
                'vclock': ['vcl', 'Lock a voice channel'],
                'vcunlock': ['vcul', 'Unlock a voice channel']
            };
            if (baseMap[c]) {
                const [alias, d] = baseMap[c];
                cmdHeader = `\`${prefix}voice ${c}\` (\`${prefix}${alias}\`)`;
                desc = d;
            } else {
                const cmd = client?.commands?.get(cmdName);
                desc = cmd?.data?.description || 'No description available.';
                cmdHeader = `\`${prefix}voice ${c}\``;
            }
        } else {
            const cmd = client?.commands?.get(cmdName);
            desc = cmd?.data?.description || 'No description available.';

            if (categoryTitle === 'Roleplay' && c !== 'roleplay') {
                desc = `Perform the ${c} action.`;
            }

            const subCategory = categoryTitle === 'Voice' ? 'voice ' : '';
            cmdHeader = `\`${prefix}${subCategory}${c}\``;
        }

        return `> **${cmdHeader}**\n└ *${desc}*`;
    }).join('\n\n');

    const navRow = new ActionRowBuilder();

    if (totalPages > 1) {
        if (page === 0) {
            // Page 1: Home and Next
            navRow.addComponents(
                new ButtonBuilder().setCustomId('help_home').setLabel('Home').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`help_cat_page_${category.toLowerCase()}_${page + 1}`).setLabel('Next').setStyle(ButtonStyle.Secondary)
            );
        } else if (page === totalPages - 1) {
            // Last Page: Back and Home
            navRow.addComponents(
                new ButtonBuilder().setCustomId(`help_cat_page_${category.toLowerCase()}_${page - 1}`).setLabel('Back').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('help_home').setLabel('Home').setStyle(ButtonStyle.Secondary)
            );
        } else {
            // Intermediate Pages: Back, Home, Next
            navRow.addComponents(
                new ButtonBuilder().setCustomId(`help_cat_page_${category.toLowerCase()}_${page - 1}`).setLabel('Back').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId('help_home').setLabel('Home').setStyle(ButtonStyle.Secondary),
                new ButtonBuilder().setCustomId(`help_cat_page_${category.toLowerCase()}_${page + 1}`).setLabel('Next').setStyle(ButtonStyle.Secondary)
            );
        }
    } else {
        navRow.addComponents(
            new ButtonBuilder().setCustomId('help_home').setLabel('Home').setStyle(ButtonStyle.Secondary)
        );
    }

    const icon = categoryEmojis[categoryTitle] || 'ℹ️';
    const targetGuildId = guildId || user?.guild?.id || client.guilds.cache.first()?.id;
    const guild = client?.guilds.cache.get(targetGuildId);
    const botAvatar = guild ? guild.members.me.displayAvatarURL({ size: 1024, extension: 'png' }) : (client?.user?.displayAvatarURL({ size: 1024, extension: 'png' }));

    const categoryGif = CORE_MODULES.includes(categoryTitle)
        ? 'https://cdn.discordapp.com/attachments/1562730459400503367/1562756154197671976/screen-20261022-1421073.gif?ex=6adb2595&is=6ad9d415&hm=d4ef995f36f0e00a5903913f1ef53f1cf0dcf300981c29868904a25b6a6d2466&'
        : 'https://cdn.discordapp.com/attachments/1562730459400503367/1562756153899745310/screen-20261022-1428242.gif?ex=6adb2595&is=6ad9d415&hm=6ac2fb0ddc9461f1643637970429b5c8684c0abf1a2de352c0baa93096743e6d&';
    const categoryContent =
        `### ${icon} [${categoryTitle} Commands](${ 'https://discord.gg/3HYkqmuVth' }) [\`${cmds.length}\`]\n` +
        `-# Page ${page + 1}/${totalPages || 1}\n\n` +
        `${cmdList.replace(/\*\*(.*?)\*\*/g, '$1')}`;

    const container = new ContainerBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(categoryContent))
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addMediaGalleryComponents(buildHelpGallery(categoryGif))
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(buildCategorySelect('help_category_select_core', 'Select Core Modules', CORE_MODULES))
        .addActionRowComponents(buildCategorySelect('help_category_select_extra', 'Select Extra Modules', EXTRA_MODULES))
        .addActionRowComponents(navRow);

    return container;
}

function buildMentionContainer(legacyPrefix, author, guild, client) {
    const botName = client?.user?.username || 'The Blueshot';
    const botAvatar = guild.members.me.displayAvatarURL({ size: 1024, extension: 'png' });
    const db = require('./database');
    const botSettings = db.get('bot_settings', guild.id, { prefixes: [process.env.PREFIX || '?'] });
    const prefixes = botSettings.prefixes || [process.env.PREFIX || '?'];
    const primaryPrefix = prefixes[0];
    const prefixString = prefixes.join('`, `');

    const mainSection = new SectionBuilder()
        .addTextDisplayComponents(
            new TextDisplayBuilder().setContent(`## Hey, I'm ${botName}`),
            new TextDisplayBuilder().setContent(
                `**__About Me__**\n` +
                `<a:doty:1495856110496645250> Hey <@${author.id}>, I'm ${botName} - your server's companion.\n` +
                `**__Server Info__**\n` +
                `<a:doty:1495856110496645250> My Prefix for this server: **\`${prefixString}\`**\n` +
                `<a:doty:1495856110496645250> Server Id: \`${guild.id}\`\n` +
                `<a:doty:1495856110496645250> Type \`${primaryPrefix}help\` To Get The Command List.`
            )
        )
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(botAvatar));

    return new ContainerBuilder()
        .addSectionComponents(mainSection)
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addActionRowComponents(buildFooterButtons(client));
}

module.exports = {
    categories,
    buildHomeContainer,
    buildCategoryContainer,
    buildMentionContainer,
    buildFooterButtons
};

