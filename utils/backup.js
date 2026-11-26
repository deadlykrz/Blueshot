const db = require('./database');
const { PermissionsBitField, ChannelType } = require('discord.js');

const BackupManager = {
    /**
     * 📸 CAPTURE: Take a high-fidelity snapshot of the server
     */
    async createSnapshot(guild) {
        try {
            const roles = guild.roles.cache
                .filter(r => !r.managed)
                .sort((a, b) => b.position - a.position)
                .map(r => ({
                    id: r.id,
                    name: r.name,
                    color: r.color,
                    hoist: r.hoist,
                    permissions: r.permissions.bitfield.toString(),
                    mentionable: r.mentionable,
                    position: r.position
                }));

            const channels = guild.channels.cache
                .filter(c => !c.isThread())
                .map(c => ({
                    id: c.id,
                    name: c.name,
                    type: c.type,
                    topic: c.topic || null,
                    nsfw: c.nsfw || false,
                    rateLimitPerUser: c.rateLimitPerUser || 0,
                    parentId: c.parentId,
                    position: c.position,
                    permissionOverwrites: c.permissionOverwrites.cache.map(o => ({
                        id: o.id,
                        type: o.type,
                        allow: o.allow.bitfield.toString(),
                        deny: o.deny.bitfield.toString()
                    }))
                }));

            const snapshot = {
                name: guild.name,
                icon: guild.iconURL(),
                banner: guild.bannerURL(),
                verificationLevel: guild.verificationLevel,
                explicitContentFilter: guild.explicitContentFilter,
                defaultMessageNotifications: guild.defaultMessageNotifications,
                roles,
                channels,
                timestamp: Date.now()
            };

            await db.saveSnapshot(guild.id, snapshot);
            return true;
        } catch (err) {
            console.error(`[BACKUP ERROR] Failed to create snapshot for ${guild.id}:`, err);
            return false;
        }
    },

    /**
     * 🛠️ RESTORE: Rebuild the server from the latest snapshot
     * HIGH-FIDELITY VERSION (Upgraded to cover modification of existing objects, role/channel positions, and @everyone permissions)
     */
    async restoreSnapshot(guild) {
        try {
            const snapshotDoc = await db.getLatestSnapshot(guild.id);
            if (!snapshotDoc || !snapshotDoc.data) return false;

            const data = snapshotDoc.data;
            const idMap = new Map(); // Maps Old ID -> New ID

            // 1. Restore Guild Settings
            await guild.edit({
                name: data.name,
                verificationLevel: data.verificationLevel,
                explicitContentFilter: data.explicitContentFilter,
                defaultMessageNotifications: data.defaultMessageNotifications
            }).catch(() => { });

            // 2. Restore Roles
            const rolesToRestore = [...data.roles].sort((a, b) => a.position - b.position);
            const rolePositionUpdates = [];

            for (const r of rolesToRestore) {
                let role;
                if (r.name === '@everyone') {
                    role = guild.roles.everyone;
                } else {
                    role = guild.roles.cache.find(role => role.name === r.name && !role.managed);
                }

                if (!role) {
                    role = await guild.roles.create({
                        name: r.name,
                        color: r.color,
                        hoist: r.hoist,
                        permissions: BigInt(r.permissions),
                        mentionable: r.mentionable,
                        reason: '[The Blueshot RECOVERY] Restoring Server State'
                    }).catch(() => null);
                } else {
                    // Update existing role properties to match snapshot exactly
                    if (r.name === '@everyone') {
                        await role.setPermissions(BigInt(r.permissions), '[The Blueshot RECOVERY] Restoring base permissions').catch(() => { });
                    } else {
                        await role.edit({
                            color: r.color,
                            hoist: r.hoist,
                            permissions: BigInt(r.permissions),
                            mentionable: r.mentionable
                        }, '[The Blueshot RECOVERY] Reverting unauthorized role changes').catch(() => { });
                    }
                }

                if (role) {
                    idMap.set(r.id, role.id);
                    if (r.name !== '@everyone') {
                        rolePositionUpdates.push({ role: role.id, position: r.position });
                    }
                }
            }

            // Restore Role Hierarchy Positions
            if (rolePositionUpdates.length > 0) {
                await guild.roles.setPositions(rolePositionUpdates).catch(() => {});
            }

            // 3. Restore Categories First
            const categories = data.channels.filter(c => c.type === ChannelType.GuildCategory);
            const channelPositionUpdates = [];

            for (const cat of categories) {
                let channel = guild.channels.cache.find(c => c.name === cat.name && c.type === ChannelType.GuildCategory);
                if (!channel) {
                    channel = await guild.channels.create({
                        name: cat.name,
                        type: cat.type,
                        position: cat.position,
                        reason: '[The Blueshot RECOVERY] Restoring Categories'
                    }).catch(() => null);
                } else {
                    await channel.edit({
                        position: cat.position
                    }).catch(() => { });
                }

                if (channel) {
                    idMap.set(cat.id, channel.id);
                    channelPositionUpdates.push({ channel: channel.id, position: cat.position });
                }
            }

            // 4. Restore Other Channels
            const otherChannels = data.channels.filter(c => c.type !== ChannelType.GuildCategory);
            for (const chan of otherChannels) {
                let channel = guild.channels.cache.find(c => c.name === chan.name && c.type === chan.type);
                const parentId = chan.parentId ? idMap.get(chan.parentId) : null;

                if (!channel) {
                    channel = await guild.channels.create({
                        name: chan.name,
                        type: chan.type,
                        topic: chan.topic,
                        nsfw: chan.nsfw,
                        rateLimitPerUser: chan.rateLimitPerUser,
                        parent: parentId,
                        position: chan.position,
                        reason: '[The Blueshot RECOVERY] Restoring Channels'
                    }).catch(() => null);
                } else {
                    await channel.edit({
                        topic: chan.topic,
                        nsfw: chan.nsfw,
                        rateLimitPerUser: chan.rateLimitPerUser,
                        parent: parentId,
                        position: chan.position
                    }).catch(() => { });
                }

                if (channel) {
                    idMap.set(chan.id, channel.id);
                    channelPositionUpdates.push({ channel: channel.id, position: chan.position });

                    // 5. Restore Permissions Overwrites (For both newly created and existing channels!)
                    if (chan.permissionOverwrites) {
                        const mappedOverwrites = chan.permissionOverwrites.map(o => ({
                            id: idMap.get(o.id) || o.id,
                            type: o.type,
                            allow: BigInt(o.allow),
                            deny: BigInt(o.deny)
                        }));
                        await channel.permissionOverwrites.set(mappedOverwrites, '[The Blueshot RECOVERY] Restoring original overrides').catch(() => { });
                    }
                }
            }

            // Restore Channel Positions
            if (channelPositionUpdates.length > 0) {
                await guild.channels.setPositions(channelPositionUpdates).catch(() => {});
            }

            return true;
        } catch (err) {
            console.error(`[RESTORE ERROR] Failed to restore snapshot for ${guild.id}:`, err);
            return false;
        }
    }
};

module.exports = BackupManager;
