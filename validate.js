const fs = require('fs');
const path = require('path');
const commandsPath = path.join(process.cwd(), 'commands');
const files = fs.readdirSync(commandsPath).filter(f => f.endsWith('.js'));
const prefixOnlyCommands = [
    'vcdeafen.js', 'vckick.js', 'vclock.js', 'vcmove.js', 'vcmute.js', 'vcundeafen.js', 'vcunlock.js', 'vcunmute.js',
    'hide.js', 'hideall.js', 'unhide.js', 'unhideall.js', 'lock.js', 'lockall.js', 'unlock.js', 'unlockall.js',
    'setjoinchannel.js', 'setleavechannel.js', 'unsetwelcomechannel.js', 'unsetleavechannel.js',
    'addinvites.js', 'clearinvites.js', 'removeinvites.js', 'resetmyinvites.js', 'inviteinfo.js', 'inviter.js', 'invites.js',
    'automod.js', 'automodwhitelist.js', 'autonick.js', 'autoreact.js', 'autoresponder.js', 'autorole.js',
    'steal.js', 'stealall.js', 'emojilist.js',
    'ban.js', 'softban.js', 'unban.js', 'unbanall.js', 'chatban.js', 'chatunban.js', 'kick.js', 'timeout.js', 'untimeout.js',
    'profile.js', 'boostrole.js', 'unsetboost.js', 'boostdm.js', 'boostautoname.js', 'boostcount.js', 'testboost.js',
    'broadcastdm.js', 'editsnipe.js', 'eval.js', 'invited.js', 'lavalink.js', 'testdm.js', 'testunban.js',
    'node.js', 'noprefix.js', 'reboot.js', 'serverleave.js', 'serverwl.js',
    'premium.js', 'presence.js', 'extraowner.js', 'team.js'
];
const map = {};
for (const file of files) {
    if (prefixOnlyCommands.includes(file)) continue;
    const c = require(path.join(commandsPath, file));
    if (c.data && c.execute) {
        const data = typeof c.data.toJSON === 'function' ? c.data.toJSON() : c.data;
        const name = data.name;
        if (map[name]) console.log(`DUPLICATE: ${name} is in ${map[name]} and ${file}`);
        map[name] = file;
    }
}
