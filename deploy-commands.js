const { REST, Routes } = require('discord.js');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const commands = [];
const commandsPath = path.join(__dirname, 'commands');
const commandFiles = fs.readdirSync(commandsPath).filter(file => file.endsWith('.js'));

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

for (const file of commandFiles) {
    if (prefixOnlyCommands.includes(file)) continue;

    const filePath = path.join(commandsPath, file);
    const command = require(filePath);
    if ('data' in command && 'execute' in command) {
        const data = typeof command.data.toJSON === 'function' 
            ? command.data.toJSON() 
            : command.data;
        commands.push(data);
    }
}


const rest = new REST().setToken(process.env.TOKEN);

(async () => {
    try {
        console.log(`🚀 The Blueshot: Started refreshing ${commands.length} application (/) commands.`);

        // The put method is used to fully refresh all commands in the guild with the current set
        // Note: For global commands, use Routes.applicationCommands(process.env.CLIENT_ID) 
        // Note: Guild commands update instantly, global ones can take up to an hour.

        // Let's get the Client ID first from the token if not in env
        // Or just ask the user to provide it.
        const clientId = process.env.CLIENT_ID || '1347942485586612265'; // Using a placeholder or I can try to fetch it

        const data = await rest.put(
            Routes.applicationCommands(clientId),
            { body: commands },
        );

        console.log(`<:TickYes:1562333941804040233> The Blueshot: Successfully reloaded ${data.length} application (/) commands.`);
    } catch (error) {
        console.error(error);
    }
})();
