# 💙 Blueshot

[![Discord](https://img.shields.io/badge/Discord-Join%20Support-5865F2?style=for-the-badge&logo=discord&logoColor=white)](https://discord.gg/3HYkqmuVth)
[![Node.js](https://img.shields.io/badge/Node.js-24+-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![License](https://img.shields.io/badge/License-ISC-blue?style=for-the-badge)](package.json)

**One bot. A lot of server infrastructure.** Blueshot combines moderation, server security, music, automation, and community tools with a web dashboard for configuration.

| Project | Details |
|---|---|
| Support | [Join the Blueshot support server](https://discord.gg/3HYkqmuVth) |
| Developer | [Deadly (`deadlykrz`)](https://github.com/deadlykrz) |
| Dashboard | Served by the bot backend on port `2015` by default |
| Runtime | Node.js 24+, npm, and MongoDB |

## ✨ What Blueshot Does

| Area | Included tools |
|---|---|
| 🛡️ Server security | Anti-nuke, anti-bot, anti-raid controls, and security configuration |
| 🤖 Moderation | Auto moderation, filters, member actions, role tools, and moderation logs |
| ⚙️ Automation | Welcome/leave messages, autoroles, reaction roles, boost events, and autoresponders |
| 🎵 Music | Playback, queues, voice controls, autoplay, lyrics, and Lavalink integration |
| 🧑‍🤝‍🧑 Community | Invite tracking, tickets, reports, giveaways, polls, and suggestions |
| 🧰 Utilities | Server/member information, backups, emoji tools, and general-purpose commands |
| 📊 Dashboard | Configure server features, review logs, manage embeds, and inspect bot status |

Commands are organized under `commands/`; dashboard pages and API code live under `dashboard/`.

## 🔗 Support

- **Support server:** <https://discord.gg/3HYkqmuVth>
- **Developer:** [DeadlyKRZ](https://github.com/deadlykrz)
- **Developer credits:** All Blueshot development credit belongs to **Deadly**, username **deadlykrz**.

## 🧰 Requirements

- Node.js **24 or newer** recommended
- npm
- MongoDB
- A Discord application and bot token
- Discord OAuth2 credentials for dashboard login
- Optional Spotify, Giphy, Lavalink, and external API credentials

## 🚀 Installation

```bash
git clone https://github.com/deadlykrz/Blueshot.git
cd Blueshot
npm ci
npm ci --prefix dashboard/frontend
cp .env.example .env
```

Open `.env` and fill in your real values, then build the dashboard assets:

```bash
npm run build
```

**Never commit or share `.env`; it contains credentials.**

### Discord setup

1. Create or select a Discord application in the [Discord Developer Portal](https://discord.com/developers/applications).
2. Enable a bot and copy its token into `TOKEN`.
3. Put the application ID into `CLIENT_ID`.
4. For dashboard OAuth2, copy the OAuth2 client secret into `CLIENT_SECRET`.
5. Add this redirect URL to the application's OAuth2 redirects:

   ```text
   http://localhost:2015/auth/discord/callback
   ```

6. Invite the bot with permission scopes `bot` and `applications.commands`, plus the permissions required by the features you enable.

### Environment variables

| Variable | Purpose |
|---|---|
| `TOKEN` | Discord bot token |
| `CLIENT_ID` | Discord application and OAuth2 client ID |
| `CLIENT_SECRET` | Discord OAuth2 client secret |
| `SESSION_SECRET` | Secret used to sign dashboard sessions; set a long random value |
| `REDIRECT_URI` | Dashboard OAuth2 callback URL |
| `FRONTEND_URL` | Public dashboard URL |
| `DASHBOARD_PORT` | Dashboard HTTP port; default `2015` |
| `MONGODB_URI` | MongoDB connection URI |
| `PREFIX` | Legacy or fallback command prefix |
| `OWNER_ID` | Bot owner's Discord user ID |
| `DEV_LOG_CHANNEL_ID` | Optional developer log channel |
| `SPOTIFY_ID` | Optional Spotify client ID |
| `SPOTIFY_SECRET` | Optional Spotify client secret |
| `GIPHY_API_KEY` | Optional Giphy API key |
| `EMOJI_GUILD_ID` | Optional guild ID to include if it is not in the bot's cached guild list |

## ▶️ Start Blueshot

```bash
npm start
```

This starts:

- the sharded Discord bot through `blueshot.js` and `shards.js`;
- the dashboard backend through `dashboard/backend/server.js`.

Dashboard URL:

```text
http://localhost:2015
```

The dashboard production files are served from `dashboard/frontend/dist`.

## 🧾 Useful scripts

| Command | Purpose |
|---|---|
| `npm start` | Start the bot and dashboard |
| `npm run deploy` | Register Discord application commands |
| `npm run build` | Build the dashboard frontend |
| `npm run dashboard:backend` | Start only the dashboard backend |
| `npm run dashboard:frontend` | Start the dashboard Vite development server |
| `npm run upload-emojis` | Upload source/guild emojis to the Discord application |

### Frontend development

```bash
npm run dashboard:frontend
```

Vite normally runs on `http://localhost:5173`. Keep the backend running for API and OAuth features.

### Build the dashboard

```bash
npm run build
```

## 😀 Emoji uploader

```bash
npm run upload-emojis
```

The uploader scans supported project files and fetches the latest emoji catalog from every guild the bot can access. It uploads missing emojis to the application identified by `CLIENT_ID`, reuses matching application emojis on later runs, and rewrites recognized emoji references in project files. A mapping is saved to `.emoji-map.json`.

Set `TOKEN` and `CLIENT_ID` first. The bot must be able to access the source guilds, and Discord's application emoji limit still applies. Review the changed files after a run; the uploader does not modify references it cannot map. Run it before restarting the bot after adding new emoji references.

## ☁️ Production notes

- Use HTTPS and a real public callback URL in production.
- Set `FRONTEND_URL` and `REDIRECT_URI` to production URLs.
- Restrict MongoDB and application credentials appropriately.
- Back up `.env` and database data securely outside the repository.
- Build the frontend whenever dashboard source files change.
- The source repository must never contain `.env`, credentials, tokens, or `node_modules`.
- Give `SESSION_SECRET` a unique production value and keep the dashboard behind HTTPS.

## 🛠️ Troubleshooting

- **Missing `dotenv`:** run `npm ci` from the project root.
- **MongoDB connection failure:** verify `MONGODB_URI` and database connectivity.
- **Dashboard OAuth failure:** verify `CLIENT_ID`, `CLIENT_SECRET`, redirect URI, and Developer Portal OAuth redirect registration.
- **No music audio:** verify Lavalink connectivity and host/runtime support for FFmpeg.
- **Missing application emojis:** run `npm run upload-emojis` and confirm the bot can read the source guild emojis.
- **Commands missing:** run `npm run deploy` after changing slash-command definitions.

## 👤 Credits

All Blueshot development credit goes to **Deadly** (`deadlykrz`).

Powered by **Ferox Development**.
