<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=300%C2%A7ion=header&text=AIVI%20Tohka%20checkbot&fontSize=60&fontColor=F3E8FF&animation=twinkling" alt="AIVI-Tohka checkbot"/>
</div>

<div align="center">
<img src="https://imgur.com/rMQ7WOf.png" alt="AIVI-Tohka checkbot" width="96"/>
</div>

<div align="center">
<img src="https://img.shields.io/badge/discord.js-14-7C3AED?style=for-the-badge&logo=discord&logoColor=white"/>
<img src="https://img.shields.io/badge/Node.js-%3E%3D18-8B5CF6?style=for-the-badge&logo=node.js&logoColor=white"/>
<img src="https://img.shields.io/badge/ES%20Modules-Enabled-A855F7?style=for-the-badge"/>
<img src="https://img.shields.io/badge/MongoDB-8A2BE2?style=for-the-badge&logo=mongodb&logoColor=white"/>
</div>

<div align="center">
<i>High‑performance Discord checkbot with hot‑reload, AI orchestration, MongoDB, and production‑ready ops.</i>
</div>

---

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Highlights

</div>



- **Discord.js v14** ⇢ Modern client with granular intents and partials

- **Hot Reload** ⇢ `chokidar` command reloader + `nodemon` process reload

- **AI Layer** ⇢ Personality, safety, dialogue, knowledge base orchestration

- **Persistence** ⇢ MongoDB via `mongoose` with health and reconnection

- **Commands** ⇢ Prefix + Slash, deploy global or to dev guild, toggles by category

- **Cooldowns** ⇢ Per-user throttling and command cooldowns

- **Webhook Logs** ⇢ Structured embeds for errors/events/system

- **Ops** ⇢ PM2, Docker, healthchecks, graceful shutdown



<br/>


<div align="center">

### <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="20" height="20"> Tech Stack

</div>


<div align="center">

| Layer | Tools |
| :---: | :---: |
| Runtime | Node.js 20+, ES Modules |
| Discord | discord.js 14 |
| Data | MongoDB, mongoose |
| DevX | nodemon, chokidar hot reload |
| NLP/Utils | natural, franc, tinyld, axios |
| Media | @napi-rs/canvas |

</div>

---

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Project Structure

</div>

```
.
├─ bot/                  # Core bot code (commands, events, handlers)
├─ Dockerfile            # Production image
├─ docker-compose.yml    # Local container orchestration
├─ nodemon.json          # Dev reload config
├─ package.json          # Scripts and deps
└─ README.md             # This file
```

---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Getting Started

</div>

### <img src="https://img.icons8.com/?size=100&id=12137&format=png&color=7C3AED" width="20" height="20"> Prerequisites

- **<img src="https://img.icons8.com/?size=20&id=hsPbhkOH4FMe&format=png&color=7C3AED" width="16" height="16"> Node.js 20+**
- **<img src="https://img.icons8.com/?size=20&id=tBBf3P8HL0vR&format=png&color=7C3AED" width="16" height="16"> MongoDB database** (local or Atlas)

### <img src="https://img.icons8.com/?size=100&id=12137&format=png&color=7C3AED" width="20" height="20"> Installation

</div>

```bash
# 1) Install deps
pnpm install

# 2) Copy env template and fill values
cp .exemple.env .env  # Windows PowerShell: copy .exemple.env .env

# 3) Start in development
pnpm run dev
```

The bot's entry point is `bot/tohka.mjs`.

---

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Environment Variables

</div>

Create a `.env` file in the project root. Required keys:

```env
DISCORD_TOKEN=your_discord_bot_token
CLIENT_ID=your_application_client_id
PREFIX=-
DEVGUILD_ID=your_dev_guild_id
DEV_IDs=comma,separated,developer,ids
SUPPORT=https://your.support.link
MONGODB_URI=mongodb+srv://...
WEBHOOK_URL=https://discord.com/api/webhooks/...
```

> **⚠️ Security Warning:** Never commit secrets. Use `.env` locally and secure secrets in deployment (e.g., Vercel/Render/host env vars, Docker secrets, or PM2 ecosystem files).

---

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Scripts

</div>


<div align="center">

| Script | Purpose |
| :---: | :---: |
| `npm run dev` | Start with hot reload (nodemon) |
| `npm start` | Start the bot (node) |
| `npm run pm2` | Launch with PM2 (`pm2 start bot/tohka.mjs --name tohka`) |
| `npm run pm2:stop` | Stop PM2 process |
| `npm run pm2:restart` | Restart PM2 process |
| `npm run pm2:delete` | Delete PM2 process |

</div>

---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Deployment

</div>

<div align="center">

| Method | Description |
| :---: | :---: |
| **PM2** | `npm run pm2` · start named process |
| **Docker** | `docker compose up --build -d` · build and run with Docker Compose |
| **Bare Node** | `npm ci --only=production` · install production deps, `node bot/tohka.mjs` · start bot |

</div>

---

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Architecture Overview

</div>

### <img src="https://img.icons8.com/?size=20&id=12186&format=png&color=7C3AED" width="20" height="20"> Client Boot

- `bot/tohka.mjs` creates the `Client` with `intents.getIntentArray()` and `partials.getPartialsArray()`
- Injects runtime properties: `commands`, `prefixCommands`, `slashCommands`, `cooldowns`, `config`, `webhookLogger`, `fileReloader`
- Graceful shutdown on `SIGINT`/`SIGTERM`, plus handlers for `uncaughtException` and `unhandledRejection`

### <img src="https://img.icons8.com/?size=20&id=12186&format=png&color=7C3AED" width="20" height="20"> Loaders

`core/loaders/SystemLoader.mjs` wires subsystems:

- `CommandHandler` · loads prefix/slash commands and deploys slash commands (global or dev guild)
- `EventHandler` · loads and registers events (once/on)
- `PrefixHandler` · parses and executes prefix commands (cooldowns, errors, stats)
- `TokenHandler` · optional multi-token orchestration via `TokenManager`
- `AIManager` · conversational layer, safety, rate-limits, knowledge, health
- `CooldownManager` · user-level throttling
- `DataManager` · background auto-sync every 15 minutes

### <img src="https://img.icons8.com/?size=20&id=12186&format=png&color=7C3AED" width="20" height="20"> Observability & Ops

- `core/logger/Logger.mjs` ANSI color logger
- `core/logger/WebhookLogger.mjs` structured embeds to a Discord webhook
- `core/system/FileReloader.mjs` chokidar-based hot-reload for commands (add/edit/delete with cache busting)


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Configuration Reference

</div>


Environment variables consumed in `config.mjs`:


```env
PREFIX="-"                 # Command prefix
DISCORD_TOKEN=...          # Bot token (required)
CLIENT_ID=...              # App client ID (required)
DEVGUILD_ID=...            # Dev guild for slash deploy (if not global)
DEV_IDs=111,222            # Comma-separated developer IDs
SUPPORT=https://discord.gg/...
MONGODB_URI=mongodb+srv://... # Mongo connection (required)
WEBHOOK_URL=https://discord.com/api/webhooks/... # Optional log webhook

# Slash toggles (default true unless explicitly "false")
SLASH_COMMANDS_ENABLED=true
SLASH_COMMANDS_GLOBAL=false # true = global deploy, false = dev guild
SLASH_GENERAL_ENABLED=true
SLASH_CHANNEL_ENABLED=true
SLASH_DEV_ENABLED=true
SLASH_LEADBOARD_ENABLED=true
SLASH_ROLES_ENABLED=true
SLASH_SERVER_ENABLED=true
SLASH_USER_ENABLED=true
SLASH_WEBHOOK_ENABLED=true
```
Intents/partials are defined in `config/intents.mjs` and include guilds, members, presences, voice, message content, DMs, moderation, auto-mod, and more.


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Command System

</div>


### <img src="https://img.icons8.com/?size=20&id=11697&format=png&color=7C3AED" width="20" height="20"> Prefix Commands

- Structure: `bot/commands/prefix/<category>/<n>.mjs`
- Execution via `prefixHandler` with cooldowns and rich error feedback
- Stats: total uses, unique users, guild spread, last used

### <img src="https://img.icons8.com/?size=20&id=11697&format=png&color=7C3AED" width="20" height="20"> Slash Commands

- Structure: `bot/commands/slash/<category>/<n>.mjs` exporting `data` (SlashCommandBuilder) and `execute`
- Deployment: global or dev guild via `commandHandler.deploySlashCommands()` at ready-time
- Dynamic enable/disable supported via config categories


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Event System

</div>


- `eventHandler` autoloads `bot/events/*.mjs`
- Supports single or array exports, `once` or persistent listeners
- Robust error capture with stack snippet logging and webhook reporting


---

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> AI Subsystem

</div>

**`aiManager.mjs` orchestrates:**

- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Personality, dialogue, knowledge base, safety checks
- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Rate limiting per user and short cooldowns via `CooldownManager`
- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Only handles non-prefixed messages, DMs, or bot mentions/"tohka" prefix
- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Health monitoring via `services/monitoring/aiHealthService.mjs`

> **Metrics exposed internally:** total/successful requests, conversations, errors, cache hits, safety checks, dialogue managed, knowledge learned, average ping.


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Token Handling (Optional)

</div>


**`tokenHandler` + `tokenManager` support multiple tokens:**

- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Load, initialize, and report status (active/failed/unknown)
- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Retry strategy with capped attempts
- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Aggregated stats: active tokens, guilds, average ping


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Hot Reloading

</div>


**`FileReloader` watches `bot/commands` and on change:**

- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Clears module cache safely
- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Reloads prefix or slash command in-place
- <img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Supports add/edit/delete with debounced re-import

> **Development:** Uses `nodemon.json` to restart the process on non-command changes.


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Deployment Matrix

</div>

<div align="center">

| Method | Description |
| :---: | :---: |
| **PM2** | `npm run pm2` · start named process |
| **Docker** | `docker compose up --build -d` · build and run with Docker Compose |
| **Bare Node** | `npm ci --only=production` · install production deps, `node bot/tohka.mjs` · start bot |

</div>

---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Troubleshooting

</div>


- **<img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Login fails** · Check `DISCORD_TOKEN`, privileged intents in Developer Portal.
- **<img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Slash commands missing** · Ensure `CLIENT_ID`, `DEVGUILD_ID` (if not global), and that bot is in the dev guild. Verify `SLASH_*` toggles.
- **<img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Mongo errors** · Validate `MONGODB_URI`, IP allowlist, and SRV DNS; check `database.options` timeouts.
- **<img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> No hot reload** · Ensure file changes are under `bot/commands`; chokidar ignores lock/log/tmp files.
- **<img src="https://img.icons8.com/?size=20&id=12740&format=png&color=7C3AED" width="16" height="16"> Webhook logs not sent** · Validate `WEBHOOK_URL` format; module parses id/token from URL.


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Observability & Health

</div>


- **<img src="https://img.icons8.com/?size=20&id=12613&format=png&color=7C3AED" width="16" height="16"> Console logger** with colorful symbols and levels
- **<img src="https://img.icons8.com/?size=20&id=12613&format=png&color=7C3AED" width="16" height="16"> Webhook embeds** for errors/info/guild/voice/system events
- **<img src="https://img.icons8.com/?size=20&id=12613&format=png&color=7C3AED" width="16" height="16"> Docker healthcheck** and PM2 process supervision
- **<img src="https://img.icons8.com/?size=20&id=12613&format=png&color=7C3AED" width="16" height="16"> AI health** via `AIHealthService` and `getHealthMetrics()` methods


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=A78BFA&height=120&section=header" alt="Divider"/>
</div>

<div align="center">

## <img src="https://img.icons8.com/?size=100&id=7SwJcmEgPJNq&format=png&color=7C3AED" width="30" height="30"> Security & Secrets

</div>


- **<img src="https://img.icons8.com/?size=20&id=12613&format=png&color=7C3AED" width="16" height="16"> Token Security:** Do not commit real tokens or URIs. Rotate any exposed values immediately.
- **<img src="https://img.icons8.com/?size=20&id=12613&format=png&color=7C3AED" width="16" height="16"> Environment Management:** Use `.env` locally; use secret managers for production (PM2 ecosystem, Docker secrets, platform env vars).
- **<img src="https://img.icons8.com/?size=20&id=12613&format=png&color=7C3AED" width="16" height="16"> Discord Intents:** Limit intents to required scope; disable message content if not needed.
- **<img src="https://img.icons8.com/?size=20&id=12613&format=png&color=7C3AED" width="16" height="16"> Input Validation:** Validate user input in commands; use `PrefixHandler` error flows.


---


<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=7C3AED&height=140&section=footer" alt="Footer Wave"/>

### Built with <img src="https://img.icons8.com/?size=100&id=124333&format=png&color=7C3AED" width="20" height="20">  by VI Kon