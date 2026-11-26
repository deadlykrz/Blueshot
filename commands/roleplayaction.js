const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const db = require('../utils/database');
const fetch = require('node-fetch');

const NSFW_ACTIONS = [
    'ass', 'toys', 'yuri', 'boobs', 'pussy', 'futa', 'neko', 'feet', 'cum', 'blowjob',
    'boobjob', 'handjob', 'pussylick', 'whip', 'bdsm', 'fuck', 'spank'
];

const SFW_ACTIONS = [
    'cuddle', 'hug', 'kiss', 'feed', 'poke', 'slap', 'tickle', 'pat', 'shoot', 'bite',
    'lurk', 'punch', 'highfive', 'wave', 'peck', 'sleep', 'wink', 'dance', 'yawn',
    'nom', 'yeet', 'blush', 'think', 'bored', 'stare', 'nod', 'handhold', 'smug',
    'cute', 'joke', 'kill', 'stab', 'nutkick'
];

const TEXT_ACTIONS = [
    'dih', 'gay', 'lesbian', 'retarded', 'trans', 'hot', 'cute'
];

// Fallback arrays if API fails or endpoint not supported
const FALLBACK_GIFS = {
    'hug': 'https://i.giphy.com/media/Vz58J8shFW6BvqnYTm/giphy.gif',
    'kiss': 'https://i.giphy.com/media/FqWAhOooXheE0/giphy.gif',
    'slap': 'https://i.giphy.com/media/Gf3AUz3eBNbTW/giphy.gif',
    'kill': 'https://i.giphy.com/media/11Heub6ef4HHG0/giphy.gif',
    'stab': 'https://i.giphy.com/media/GDRlhK9oF4PoA/giphy.gif',
    'nutkick': 'https://i.giphy.com/media/w29QPkDsiOMxquLJFN/giphy.gif',
    // We provide a generic one for any failed
    'default': 'https://i.giphy.com/media/4T7e4Zp9m6VWeLpZcR/giphy.gif'
};

const TWO_PLAYER_OVERRIDES = {
    'dance': [
        'https://i.giphy.com/media/blSTtZehjAZ8I/giphy.gif',
        'https://i.giphy.com/media/2t13bA7b0Xh24YVf0q/giphy.gif',
        'https://i.giphy.com/media/82yQZFcvtHdHW/giphy.gif'
    ],
    'sleep': [
        'https://i.giphy.com/media/Y2njB2ZgKjT2/giphy.gif'
    ],
    'nutkick': [
        'https://i.giphy.com/media/wDraLhcSXGUazCZNeK/giphy.gif',
        'https://i.giphy.com/media/1297e68tw6j9jS/giphy.gif',
        'https://i.giphy.com/media/3o7TKL39zT59rLFmVO/giphy.gif'
    ],
    'stab': [
        'https://i.giphy.com/media/qp8mbhx07LyYU/giphy.gif',
        'https://i.giphy.com/media/124TqtOD9Cr15e/giphy.gif',
        'https://i.giphy.com/media/GRS2sUTt11zpS/giphy.gif',
        'https://i.giphy.com/media/25RLdECCVW92/giphy.gif'
    ],
    'kill': [
        'https://i.giphy.com/media/11HeubLHnQJSAU/giphy.gif',
        'https://i.giphy.com/media/11T1ycqZrdqh93y/giphy.gif',
        'https://i.giphy.com/media/yo3TC0yeHd53G/giphy.gif',
        'https://i.giphy.com/media/9AI3DOykneHEyxsCwx/giphy.gif'
    ]
};

module.exports = {
    data: new SlashCommandBuilder()
        .setName('roleplayaction')
        .setDescription('Roleplay actions (hug, kiss, etc.)')
        .addUserOption(option =>
            option.setName('target')
                .setDescription('The user to perform the action on')
                .setRequired(false)
        ),

    // Internal property to bypass strict check for "roleplayaction" name in Slash
    isRoleplay: true,

    async execute(interaction, args) {
        const { ContainerBuilder, TextDisplayBuilder } = require('discord.js');

        // 1. Check if feature is enabled
        const settings = db.get('roleplay_settings', interaction.guildId, { enabled: false });
        const isOwner = interaction.user.id === process.env.OWNER_ID;

        if (!settings.enabled && !isOwner) {
            const errEmbed = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> Roleplay commands are disabled in this server. Use \`?roleplay enable\` to enable them.`)
                );
            return interaction.reply({ components: [errEmbed], flags: MessageFlags.IsComponentsV2 })
                .then(m => { if (m) setTimeout(() => m.delete().catch(() => { }), 3000); });
        }

        // 2. Identify the action (interactionMock._rawName holds the exact prefix command used like "hug")
        let action = (interaction._rawName || interaction.commandName).toLowerCase();

        // If they actually used the slash command /roleplayaction, they might not have a raw name. 
        if (action === 'roleplayaction') action = 'hug'; // default

        const isNsfw = NSFW_ACTIONS.includes(action);

        // 3. Check NSFW channel requirement
        if (isNsfw && !interaction.channel.nsfw && !isOwner) {
            const errEmbed = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`🔞 This command requires an **NSFW** channel.`)
                );
            return interaction.reply({ components: [errEmbed], flags: MessageFlags.IsComponentsV2 })
                .then(m => { if (m) setTimeout(() => m.delete().catch(() => { }), 3000); });
        }

        // 4. Determine Target
        let target = interaction.options ? interaction.options.getUser('target') : null;
        if (!target && args && args[0]) {
            // Mention parse (e.g., <@123456789>)
            const mentionMatch = args[0].match(/<@!?(\d+)>/);
            if (mentionMatch) {
                target = interaction.client.users.cache.get(mentionMatch[1]);
            } else {
                target = interaction.client.users.cache.get(args[0]);
            }
        }

        // If no target provided, target is the author
        const effectiveTarget = target || interaction.user;

        // 4.5. Check if it's a Text Action (dih, gay, lesbian, etc.)
        if (TEXT_ACTIONS.includes(action)) {
            return handleTextAction(interaction, action, effectiveTarget);
        }

        // 5. Fetch GIF from APIs
        let gifUrl = FALLBACK_GIFS[action] || FALLBACK_GIFS['default'];
        let animeName = 'Unknown Anime';

        // Override if we have hand-picked premium SFW anime GIF lists for this action
        if (TWO_PLAYER_OVERRIDES[action]) {
            const arr = TWO_PLAYER_OVERRIDES[action];
            gifUrl = arr[Math.floor(Math.random() * arr.length)];
            animeName = "N/A";
        } else {
            try {
                if (isNsfw) {
                    // Try PurrBot v2 API first for explicit GIFs
                    let purrAction = action;
                    if (action === 'ass') purrAction = 'anal';
                    if (action === 'yuri') purrAction = 'yuri'; // Purrbot has yaoi, fallback may vary

                    const response = await fetch(`https://api.purrbot.site/v2/img/nsfw/${purrAction}/gif`);
                    let gotGif = false;

                    if (response.ok) {
                        const data = await response.json();
                        if (data.error === false && data.link) {
                            gifUrl = data.link;
                            animeName = "N/A";
                            gotGif = true;
                        }
                    }

                    // Fallback to nekos.life NSFW endpoints if purrbot failed/unavailable for that category
                    if (!gotGif) {
                        const nlMap = {
                            'ass': 'anal', 'boobs': 'boobs', 'cum': 'cum', 'blowjob': 'blowjob',
                            'pussy': 'pussy', 'pussylick': 'pussy', 'spank': 'spank', 'yuri': 'yuri'
                        };
                        const nlAction = nlMap[action] || 'Random_hentai_gif';
                        const nlRes = await fetch(`https://nekos.life/api/v2/img/${nlAction}`);
                        if (nlRes.ok) {
                            const nlData = await nlRes.json();
                            if (nlData.url) {
                                gifUrl = nlData.url;
                                animeName = "N/A";
                                gotGif = true;
                            }
                        }
                    }

                    // Fallback to nekobot pgif if still nothing
                    if (!gotGif) {
                        const nekoRes = await fetch(`https://nekobot.xyz/api/image?type=pgif`);
                        if (nekoRes.ok) {
                            const data = await nekoRes.json();
                            if (data.success && data.message) {
                                gifUrl = data.message;
                                animeName = "N/A";
                            }
                        }
                    }
                } else {
                    let gotGif = false;
                    try {
                        // Try nekos.best SFW API
                        const response = await fetch(`https://nekos.best/api/v2/${action}`);
                        if (response.ok) {
                            const data = await response.json();
                            if (data.results && data.results.length > 0) {
                                gifUrl = data.results[0].url;
                                animeName = data.results[0].anime_name || 'Unknown Anime';
                                gotGif = true;
                            }
                        }
                    } catch (e) {}

                    if (!gotGif) {
                        try {
                            // Try nekos.life SFW as fallback
                            const nlRes = await fetch(`https://nekos.life/api/v2/img/${action}`);
                            if (nlRes.ok) {
                                const nlData = await nlRes.json();
                                if (nlData.url) {
                                    gifUrl = nlData.url;
                                    animeName = "N/A";
                                    gotGif = true;
                                }
                            }
                        } catch (e) {}
                    }

                    if (!gotGif) {
                        try {
                            // Try Giphy Search API as third-level SFW fallback
                            const apiKey = process.env.GIPHY_API_KEY || 'RviVaygH01rDhI0hkrNOcojQP1DcpucI';
                            const query = encodeURIComponent(`anime ${action}`);
                            const giphyRes = await fetch(`https://api.giphy.com/v1/gifs/search?api_key=${apiKey}&q=${query}&limit=10&rating=g`);
                            if (giphyRes.ok) {
                                const data = await giphyRes.json();
                                if (data.data && data.data.length > 0) {
                                    const randomGif = data.data[Math.floor(Math.random() * Math.min(data.data.length, 10))];
                                    if (randomGif.id) {
                                        gifUrl = `https://i.giphy.com/media/${randomGif.id}/giphy.gif`;
                                        animeName = "N/A";
                                        gotGif = true;
                                    }
                                }
                            }
                        } catch (e) {}
                    }
                }
            } catch (err) {
                // Silently fallback if fetch fails so the bot keeps working
                // (Using the predefined fallback URLs)
            }
        }

        const embed = new EmbedBuilder()
            .setAuthor({
                name: interaction.user.username,
                iconURL: interaction.user.displayAvatarURL({ dynamic: true })
            })
            .setColor('#2b2d31')
            .setImage(gifUrl);

        if (animeName && animeName !== "N/A") {
            embed.setFooter({ text: `Anime Name: ${animeName}` });
        } else if (isNsfw) {
            embed.setFooter({ text: `The Blueshot | NSFW` });
        } else {
            embed.setFooter({ text: `The Blueshot | Roleplay` });
        }

        // 6. Handle Count & Content Formatting
        if (target) {
            if (target.id === interaction.user.id) {
                // Formatting for self-action
                embed.setDescription(`**${interaction.user.username}** ${action}s themselves...`);
                return interaction.reply({ embeds: [embed] });
            }

            // Database count tracking
            const dbKey = `${interaction.guildId}_${interaction.user.id}_${target.id}_${action}`;
            let stats = db.get('roleplay_counts', dbKey, { count: 0 });
            stats.count += 1;
            db.set('roleplay_counts', dbKey, stats);

            // Evict Format: @user1 just hugged @user2 for the 5th time (inside embed description)
            const countStr = getOrdinal(stats.count);
            const contentStr = `<@${interaction.user.id}> just **${getActionPastTense(action)}** <@${target.id}> for the **${countStr}** time`;

            embed.setDescription(contentStr);
            return interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
        } else {
            // No target, just the gif
            return interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
        }
    }
};

// Helper function for ordinal numbers (1st, 2nd, 3rd, 4th)
function getOrdinal(n) {
    const s = ["th", "st", "nd", "rd"];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

// Helper to construct past tense of actions appropriately
function getActionPastTense(action) {
    const pastTenseMap = {
        'hug': 'hugged', 'kiss': 'kissed', 'slap': 'slapped', 'tickle': 'tickled',
        'pat': 'patted', 'shoot': 'shot', 'bite': 'bit', 'punch': 'punched',
        'highfive': 'high-fived', 'wave': 'waved at', 'sleep': 'slept', 'dance': 'danced with',
        'nom': 'nommed on', 'yeet': 'yeeted', 'think': 'thought about', 'nod': 'nodded at',
        'smug': 'smugged at', 'fuck': 'fucked', 'spank': 'spanked', 'nutkick': 'kicked the nuts of',
        'joke': 'joked with', 'kill': 'killed', 'stab': 'stabbed'
    };

    if (pastTenseMap[action]) return pastTenseMap[action];

    // Simple heuristic
    if (action.endsWith('e')) return action + 'd';
    return action + 'ed';
}

// Handler for text-only fun commands
function handleTextAction(interaction, action, target) {
    const isOwner = target.id === process.env.OWNER_ID;

    // For 'dih' command
    if (action === 'dih') {
        let length;
        if (isOwner) {
            // Big for owner (e.g. 15 to 30)
            length = Math.floor(Math.random() * 16) + 15;
        } else {
            // Favor smaller sizes for more fun (0 to 10, with bias towards lower)
            length = Math.floor(Math.pow(Math.random(), 1.5) * 11);
        }

        const stringDih = `8${'='.repeat(length)}D`;
        const embed = new EmbedBuilder()
            .setColor('#2b2d31')
            .setAuthor({ name: `${target.username}'s dih`, iconURL: target.displayAvatarURL({ dynamic: true }) })
            .setDescription(stringDih);

        return interaction.reply({ embeds: [embed] });
    }

    // For percentage commands
    let percentage = 0;

    if (isOwner) {
        if (action === 'gay') percentage = Math.floor(Math.random() * 31); // 0-30%
        else if (action === 'lesbian') percentage = Math.floor(Math.random() * 61) + 40; // 40-100%
        else if (action === 'retarded') percentage = 0;
        else if (action === 'trans') percentage = 0;
        else if (action === 'hot' || action === 'cute') percentage = Math.floor(Math.random() * 31) + 70; // 70-100%
        else percentage = Math.floor(Math.random() * 101); // Fallback
    } else {
        percentage = Math.floor(Math.random() * 101); // 0-100% for normal users
    }

    const embed = new EmbedBuilder()
        .setColor('#2b2d31');

    if (target.id === interaction.user.id) {
        embed.setDescription(`<@${target.id}>: You are **${percentage}%** ${action}`);
    } else {
        embed.setDescription(`<@${target.id}> is **${percentage}%** ${action}`);
    }

    return interaction.reply({ embeds: [embed], allowedMentions: { parse: [] } });
}
