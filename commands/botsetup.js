const {
    SlashCommandBuilder,
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    SeparatorBuilder,
    SeparatorSpacingSize,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder
} = require('discord.js');
const Premium = require('../utils/premium');
const https = require('https');
const http = require('http');

function getMimeTypeFromUrl(url) {
    const ext = url.split('.').pop().split('?')[0].toLowerCase();
    const mimeTypes = {
        'png': 'image/png',
        'jpg': 'image/jpeg',
        'jpeg': 'image/jpeg',
        'gif': 'image/gif',
        'webp': 'image/webp'
    };
    return mimeTypes[ext] || 'image/png';
}

function downloadAndEncodeImage(url) {
    return new Promise((resolve) => {
        const protocol = url.startsWith('https') ? https : http;
        protocol.get(url, (response) => {
            if (response.statusCode !== 200) { 
                console.error(`❌ HTTP Error: Received status code ${response.statusCode} while fetching image`);
                resolve(null); 
                return; 
            }
            const chunks = [];
            response.on('data', (chunk) => chunks.push(chunk));
            response.on('end', () => {
                try {
                    const buffer = Buffer.concat(chunks);
                    const base64 = buffer.toString('base64');
                    const mimeType = getMimeTypeFromUrl(url);
                    const dataUri = `data:${mimeType};base64,${base64}`;
                    resolve(dataUri);
                } catch (error) { 
                    console.error('💥 Error during Buffer Encoding:', error);
                    resolve(null); 
                }
            });
        }).on('error', (err) => {
            console.error('💥 Network Error fetching image:', err);
            resolve(null);
        });
    });
}

module.exports = {
    premium: true,
    downloadAndEncodeImage,
    data: new SlashCommandBuilder()
        .setName('botsetup')
        .setDescription('Configure bot name, avatar, and identity for this server (Premium Only)')
        .addStringOption(opt => opt.setName('name').setDescription('New nickname for the bot in this server').setRequired(false))
        .addStringOption(opt => opt.setName('avatar').setDescription('URL of the new server-specific avatar').setRequired(false))
        .addStringOption(opt => opt.setName('banner').setDescription('URL of the new banner (Global Bot Identity)').setRequired(false))
        .addBooleanOption(opt => opt.setName('reset').setDescription('Reset all server-specific settings').setRequired(false)),

    async execute(interaction) {
        // --- PREMIUM & PERMISSION CHECK ---
        const isPremium = Premium.isPremiumGuild(interaction.guildId);
        const isServerOwner = interaction.user.id === interaction.guild.ownerId;
        const isDev = interaction.user.id === process.env.OWNER_ID;

        if (!isPremium) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <a:cyanbadge:1562333938507186237> Premium Required`),
                new TextDisplayBuilder().setContent(`The \`/botsetup\` command is a **Premium Only** feature for this server.`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        if (!isServerOwner && !isDev) {
            const err = new ContainerBuilder().addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:sym_crossCyan:1562333934954610749> Access Denied`),
                new TextDisplayBuilder().setContent(`Only the **Server Owner** or **Bot Developer** can manage my premium identity settings.`)
            );
            return interaction.reply({ components: [err], flags: MessageFlags.IsComponentsV2 | MessageFlags.Ephemeral });
        }

        const name = interaction.options.getString('name');
        const avatarURL = interaction.options.getString('avatar');
        const bannerURL = interaction.options.getString('banner');
        const reset = interaction.options.getBoolean('reset');

        if (!name && !avatarURL && !bannerURL && !reset) {
            return this.sendDashboard(interaction);
        }

        await interaction.deferReply();

        try {
            const results = [];

            if (reset) {
                await interaction.guild.members.me.setNickname(null);
                await interaction.client.rest.patch(`/guilds/${interaction.guildId}/members/@me`, { body: { avatar: null, banner: null } });
                const db = require('../utils/database');
                db.delete('identity', interaction.guildId);
                results.push('<:TickYes:1562333941804040233> **Identity Reset:** Restored original name, avatar, and banner for this server.');
            } else {
                if (name) {
                    await interaction.guild.members.me.setNickname(name);
                    results.push(`<:TickYes:1562333941804040233> **Name Updated:** Set nickname to \`${name}\`.`);
                }

                if (avatarURL) {
                    const avatarData = await downloadAndEncodeImage(avatarURL);
                    if (avatarData) {
                        try {
                            const { Routes } = require('discord.js');
                            await interaction.client.rest.patch(Routes.guildMember(interaction.guildId, '@me'), { body: { avatar: avatarData } });
                            results.push('<:TickYes:1562333941804040233> **Avatar Updated:** Applied new server-specific profile picture.');
                        } catch (e) {
                            console.error('💥 Avatar Handler Error:', e);
                            results.push(`<:sym_crossCyan:1562333934954610749> **Avatar API Error:** \`${e.message}\``);
                        }
                    } else {
                        results.push('<:sym_crossCyan:1562333934954610749> **Avatar Error:** Failed to download the provided image URL.');
                    }
                }

                if (bannerURL) {
                    const bannerData = await downloadAndEncodeImage(bannerURL);
                    if (bannerData) {
                        try {
                            const { Routes } = require('discord.js');
                            await interaction.client.rest.patch(Routes.guildMember(interaction.guildId, '@me'), { body: { banner: bannerData } });

                            const db = require('../utils/database');
                            const identity = db.get('identity', interaction.guildId, { banner: null });
                            db.set('identity', interaction.guildId, { ...identity, banner: bannerURL });
                            results.push('<:TickYes:1562333941804040233> **Banner Updated:** Applied new server-specific banner to bot components.');
                        } catch (err) {
                            console.error('💥 Banner Handler Error:', err);
                            results.push(`<:sym_crossCyan:1562333934954610749> **Banner API Error:** \`${err.message}\``);
                        }
                    } else {
                        results.push('<:sym_crossCyan:1562333934954610749> **Banner Error:** Failed to download the provided image URL.');
                    }
                }
            }

            const successCon = new ContainerBuilder()
                .addTextDisplayComponents(
                    new TextDisplayBuilder().setContent(`## <:automod:1562333945406816266> Identity Configuration`),
                    new TextDisplayBuilder().setContent(results.join('\n'))
                );

            return interaction.editReply({ components: [successCon], flags: MessageFlags.IsComponentsV2 });
        } catch (error) {
            console.error(error);
            const err = new ContainerBuilder().addTextDisplayComponents(new TextDisplayBuilder().setContent(`<:sym_crossCyan:1562333934954610749> **Action Failed:** ${error.message}`));
            return interaction.editReply({ components: [err], flags: MessageFlags.IsComponentsV2 });
        }
    },

    async sendDashboard(interaction) {
        const { components } = this.buildDashboard(interaction);
        return interaction.reply({ components, flags: MessageFlags.IsComponentsV2 });
    },

    buildDashboard(interaction) {
        const me = interaction.guild.members.me;
        const isPremium = Premium.isPremiumGuild(interaction.guild.id);
        const status = Premium.getStatus(interaction.guild.id);
        const db = require('../utils/database');
        const identity = db.get('identity', interaction.guildId, { banner: null });

        let pText = isPremium ? `<:TickYes:1562333941804040233> **Active**` : `<:sym_crossCyan:1562333934954610749> **Inactive**`;
        if (isPremium && status?.expiry !== -1) {
            pText += ` (Expires: <t:${Math.floor(status.expiry / 1000)}:R>)`;
        }

        const container = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <:automod:1562333945406816266> Bot Setup | Identity Dashboard`),
                new TextDisplayBuilder().setContent(`Customize The Blueshot's appearance specifically for **${interaction.guild.name}**.`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**Server Identity:**`),
                new TextDisplayBuilder().setContent(`> • **Nickname:** ${me.nickname || 'Default'}`),
                new TextDisplayBuilder().setContent(`> • **Server Avatar:** ${me.avatarURL() ? '[Custom Asset]' : 'Default'}`),
                new TextDisplayBuilder().setContent(`> • **Server Banner:** ${identity.banner ? '[Custom Asset]' : 'Default'}`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**Subscription Status:**`),
                new TextDisplayBuilder().setContent(`> • **Premium:** ${pText}`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`-# Use the buttons below to update settings. Changes are applied instantly.`)
            );

        const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('botsetup_edit_name').setLabel('Set Nickname').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('botsetup_edit_avatar').setLabel('Set Avatar').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('botsetup_edit_banner').setLabel('Set Banner').setStyle(ButtonStyle.Secondary),
            new ButtonBuilder().setCustomId('botsetup_reset').setLabel('Reset Identity').setStyle(ButtonStyle.Danger)
        );

        const row2 = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId('botsetup_refresh').setLabel('Refresh Status').setStyle(ButtonStyle.Primary)
        );

        // DEV ONLY: Add Premium Toggle
        if (interaction.user.id === process.env.OWNER_ID) {
            row2.addComponents(
                new ButtonBuilder().setCustomId(isPremium ? 'botsetup_premium_disable' : 'botsetup_premium_enable').setLabel(isPremium ? 'Disable Premium' : 'Enable Premium').setStyle(isPremium ? ButtonStyle.Danger : ButtonStyle.Success)
            );
        }

        return { components: [container, row, row2] };
    }
};
