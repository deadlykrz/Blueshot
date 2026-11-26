const { Routes } = require('discord.js');
const config = require('./config');

const panelTimers = new Map();

/**
 * Resets or starts a 5-minute inactivity timer for a message with interaction components.
 * When the timer expires, all components are disabled.
 * @param {Object} interaction The interaction object or a mock with interaction-like properties.
 */
function resetPanelTimeout(interaction) {
    const client = interaction.client || interaction.message?.client;
    const channelId = interaction.channelId || interaction.message?.channelId || interaction.channel?.id;
    const messageId = interaction.message?.id || (interaction.fetchReply ? null : interaction.id);
    
    // If we don't have a messageId yet (e.g. from a mock), we need to fetch the reply
    const getMessageId = async () => {
        if (messageId) return messageId;
        if (interaction.fetchReply) {
            const reply = await interaction.fetchReply().catch(() => null);
            return reply?.id;
        }
        return null;
    };

    const startTimer = async () => {
        const id = await getMessageId();
        if (!id || !client || !channelId) return;

        if (panelTimers.has(id)) {
            clearTimeout(panelTimers.get(id));
        }

        // Fetch message to verify components
        const targetMsg = await client.channels.cache.get(channelId)?.messages.fetch(id).catch(() => null);
        if (!targetMsg || !targetMsg.components?.length) return;

        // Recursive function to check for interactive components
        const hasInteractive = (components) => {
            return components.some(c => {
                const type = c.type;
                if (type === 2 && c.style !== 5) return true; // Non-link button
                if (type >= 3 && type <= 8) return true; // Select menus
                if (c.components && Array.isArray(c.components)) {
                    return hasInteractive(c.components);
                }
                return false;
            });
        };

        // If there are no buttons or select menus, do not start inactivity timer
        if (!hasInteractive(targetMsg.components)) return;

        const timer = setTimeout(async () => {
            try {
                const msg = await client.channels.cache.get(channelId)?.messages.fetch(id).catch(() => null);
                if (!msg || !msg.components?.length) return;

                let changed = false;
                // Recursive function to disable all interactive components
                const disableComponents = (components) => {
                    return components.map(c => {
                        const json = c.toJSON ? c.toJSON() : JSON.parse(JSON.stringify(c));
                        
                        // If it has sub-components (Container, ActionRow, etc.), recurse
                        if (json.components && Array.isArray(json.components)) {
                            json.components = disableComponents(json.components);
                        }

                        // Disable if it's an interactive element (Button, Select, etc.)
                        // Note: Link buttons (type 2, style 5) are ignored by Discord if disabled
                        if (json.type !== 1 && json.type !== 9 && json.type !== 17) {
                            if (json.type === 2 && json.style === 5) {
                                // Link buttons stay active but we can't do much about it
                            } else {
                                if (!json.disabled) {
                                    json.disabled = true;
                                    changed = true;
                                }
                            }
                        }
                        return json;
                    });
                };

                const disabled = disableComponents(msg.components);

                // Only edit/patch the message if components actually changed
                if (changed) {
                    await client.rest.patch(Routes.channelMessage(channelId, id), {
                        body: { components: disabled, flags: 32768 }
                    }).catch(() => { });
                }
            } catch (e) { }
            panelTimers.delete(id);
        }, config.PANEL_TIMEOUT);

        panelTimers.set(id, timer);
    };

    startTimer().catch(() => {});
}

module.exports = { resetPanelTimeout };
