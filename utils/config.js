/**
 * ⚙️ The Blueshot | Global Configuration
 * 
 * This file centralizes timeout durations and other constants for the bot's UI and interaction logic.
 */

module.exports = {
    // 🖥️ Panel Timeout: Duration before interactive panel buttons (Help, Settings, etc.) are disabled due to inactivity.
    PANEL_TIMEOUT: 3 * 60 * 1000, // Default: 10 Minutes

    // 🎵 Collector Timeout: Duration for track addition buttons (Remove, Play Next) in the /play command.
    COLLECTOR_TIMEOUT: 30 * 1000, // Default: 5 Minutes

    // 🔍 Search Timeout: Duration for search result pagination and selection.
    SEARCH_TIMEOUT: 5 * 60 * 1000, // Default: 10 Minutes

    // 🕒 Ticket Timeout: Duration for ticket setup states (inactive user input).
    TICKET_SETUP_TIMEOUT: 2 * 60 * 1000, // Default: 2 Minutes
};
