const db = require('./database');
const mongoose = require('mongoose');
const { ContainerBuilder, TextDisplayBuilder, ButtonBuilder, ButtonStyle, ActionRowBuilder, MessageFlags, SeparatorBuilder, SeparatorSpacingSize } = require('discord.js');

class GiveawayManager {
    constructor() {
        this.activeGiveaways = new Map(); // messageId -> data
        this.checkInterval = null;
    }

    /**
     * Wait for the DB cache to be populated (avoids race condition on startup).
     * The db.connect() preloads ALL documents, so we just wait for isReady.
     */
    async _waitForDB(maxWaitMs = 15000) {
        const start = Date.now();
        while (!db.isReady) {
            if (Date.now() - start > maxWaitMs) break;
            await new Promise(r => setTimeout(r, 200));
        }
    }

    async init(client) {
        this.client = client;

        // ✅ Fix: Wait for the DB to finish preloading its in-memory cache.
        // On bot restart, ClientReady fires before db.connect() finishes loading
        // all documents, so a plain db.get() returns empty defaults and all
        // active giveaways are silently lost.
        await this._waitForDB();

        // Load active giveaways from a LIVE MongoDB query so we never miss any.
        let activeList = [];
        try {
            const Settings = mongoose.model('Settings');
            const doc = await Settings.findOne({ module: 'giveaways', guildId: 'global' }).lean();
            if (doc && doc.settings && Array.isArray(doc.settings.active)) {
                activeList = doc.settings.active;
                // Sync the live data back into the in-memory cache
                db.cache.set('giveaways.global', doc.settings);
            }
        } catch (e) {
            // Fallback to cache if live query fails
            const fallback = db.get('giveaways', 'global', { active: [] });
            activeList = fallback.active || [];
            console.error('[GIVEAWAY] Live DB query failed, using cache fallback:', e.message);
        }

        let restored = 0;
        for (const g of activeList) {
            this.activeGiveaways.set(g.messageId, g);
            if (g.endAt <= Date.now()) {
                // Expired while offline — end it immediately
                this.endGiveaway(g.messageId);
            } else {
                restored++;
            }
        }

        if (restored > 0) {
            console.log(`[GIVEAWAY] Restored ${restored} active giveaway(s) after restart.`);
        }

        // Start checking every 10 seconds
        this.checkInterval = setInterval(() => this.checkGiveaways(), 10000);
    }

    async startGiveaway(guild, channel, prize, durationMs, winnersCount, hostId) {
        const endAt = Date.now() + durationMs;

        const embed = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <a:A_cyanthunder:1562333997995003954> Giveaway <a:A_cyanthunder:1562333997995003954>`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**## <a:cyanbadge:1562333938507186237>   ${prize}**`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<a:Cyan:1562333987836395571> **Ends:** <t:${Math.floor(endAt / 1000)}:R>\n<a:Cyan:1562333987836395571> **Winners:** \`${winnersCount}\`\n<a:Cyan:1562333987836395571> **Hosted by:** <@${hostId}>`),
                new TextDisplayBuilder().setContent(`\nReact with <a:M_giveaways:1562334202735628299> to participate!`)
            );

        const msg = await channel.send({ components: [embed], flags: MessageFlags.IsComponentsV2 });
        await msg.react('<a:M_giveaways:1562334202735628299>');

        const giveawayData = {
            messageId: msg.id,
            channelId: channel.id,
            guildId: guild.id,
            prize,
            winnersCount,
            endAt,
            hostId,
            entries: []
        };

        this.activeGiveaways.set(msg.id, giveawayData);
        this.saveToDB();
        return msg.id;
    }

    async checkGiveaways() {
        const now = Date.now();
        for (const [msgId, data] of this.activeGiveaways) {
            if (data.endAt <= now) {
                await this.endGiveaway(msgId);
            }
        }
    }

    async handleReactionAdd(reaction, user) {
        if (user.bot) return;
        const giveawayEmoji = '<a:M_giveaways:1562334202735628299>';
        if (reaction.emoji.toString() !== giveawayEmoji && reaction.emoji.name !== '🎉') return;

        const data = this.activeGiveaways.get(reaction.message.id);
        if (!data) return;

        if (!data.entries.includes(user.id)) {
            data.entries.push(user.id);
            this.saveToDB();
        }
    }

    async handleReactionRemove(reaction, user) {
        if (user.bot) return;
        const giveawayEmoji = '<a:M_giveaways:1562334202735628299>';
        if (reaction.emoji.toString() !== giveawayEmoji && reaction.emoji.name !== '🎉') return;

        const data = this.activeGiveaways.get(reaction.message.id);
        if (!data) return;

        data.entries = data.entries.filter(id => id !== user.id);
        this.saveToDB();
    }

    async updateMessage(data) {
        try {
            const channel = await this.client.channels.fetch(data.channelId).catch(() => null);
            if (!channel) return;
            const msg = await channel.messages.fetch(data.messageId).catch(() => null);
            if (!msg) return;

            const row = ActionRowBuilder.from(msg.components[0]);
            row.components[1].setLabel(`${data.entries.length}`);

            await msg.edit({ components: [msg.components[0], row], flags: MessageFlags.IsComponentsV2 });
        } catch (e) { }
    }

    async endGiveaway(messageId) {
        const data = this.activeGiveaways.get(messageId);
        if (!data) return;

        // Save to history for rerolling
        const history = db.get('giveaways_history', 'global', { list: [] });
        history.list.push(data);
        if (history.list.length > 50) history.list.shift(); // Keep only last 50 giveaways
        db.set('giveaways_history', 'global', history);

        this.activeGiveaways.delete(messageId);
        this.saveToDB();

        const channel = await this.client.channels.fetch(data.channelId).catch(() => null);
        if (!channel) return;
        const msg = await channel.messages.fetch(data.messageId).catch(() => null);

        let winners = [];
        if (data.entries.length > 0) {
            const shuffled = [...data.entries].sort(() => 0.5 - Math.random());
            winners = shuffled.slice(0, data.winnersCount);
        }

        const embed = new ContainerBuilder()
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`## <a:A_cyanthunder:1562333997995003954> Giveaway Ended <a:A_cyanthunder:1562333997995003954>`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`**## <a:cyanbadge:1562333938507186237>   ${data.prize}**`)
            )
            .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
            .addTextDisplayComponents(
                new TextDisplayBuilder().setContent(`<a:Cyan:1562333987836395571> **Ended:** <t:${Math.floor(Date.now() / 1000)}:R>\n<a:Cyan:1562333987836395571> **Hosted by:** <@${data.hostId}>\n<a:Cyan:1562333987836395571> **Winners:** ${winners.length > 0 ? winners.map(id => `<@${id}>`).join(', ') : 'No one joined.'}`)
            );

        if (msg) {
            await msg.edit({ components: [embed], flags: MessageFlags.IsComponentsV2 });
            if (winners.length > 0) {
                await channel.send({ content: `<a:M_giveaways:1562334202735628299> Congratulations ${winners.map(id => `<@${id}>`).join(', ')}! You won **${data.prize}**!` });
            }
        }
    }

    async reroll(channel, messageId) {
        const history = db.get('giveaways_history', 'global', { list: [] });
        const data = history.list.find(g => g.messageId === messageId);

        if (!data) {
            return { success: false, message: 'Giveaway data not found in recent history or is too old.' };
        }

        if (!data.entries || data.entries.length === 0) {
            return { success: false, message: 'No entries were found for this giveaway.' };
        }

        const shuffled = [...data.entries].sort(() => 0.5 - Math.random());
        const winner = shuffled[0];

        await channel.send({ content: `<a:M_giveaways:1562334202735628299> **Reroll:** Congratulations <@${winner}>! You are the new winner for **${data.prize}**!` });
        return { success: true };
    }

    saveToDB() {
        const activeList = Array.from(this.activeGiveaways.values());
        db.set('giveaways', 'global', { active: activeList });
    }
}

module.exports = new GiveawayManager();
