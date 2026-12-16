<!--
 Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 SPDX-License-Identifier: Apache-2.0
-->

# 🤖 Telegram Bot Blueprint (`@itsaorg/telegram-bot-blueprint`)

[![CI](https://github.com/itsaorg/telegram-bot-blueprint/actions/workflows/ci.yml/badge.svg)](https://github.com/itsaorg/telegram-bot-blueprint/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@itsaorg/telegram-bot-blueprint.svg)](https://www.npmjs.com/package/@itsaorg/telegram-bot-blueprint)
[![License](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-26-brightgreen.svg)](https://nodejs.org/)

Start a TypeScript Telegram bot with one command. It uses [grammY](https://grammy.dev/) with retry and rate limiting, runs on long polling locally and on a webhook in production, keeps each chat's step in Redis, and is built on [`@itsaorg/fastify-blueprint`](https://github.com/itsaorg/fastify-blueprint), so it also has `/health`, Prometheus `/metrics`, a small Docker image and the full [`@itsaorg/ts-blueprint`](https://github.com/itsaorg/ts-blueprint) toolchain. The bot is a thin channel adapter: it holds no database, and every product action is a call to your own API.

---

## 📑 Table of Contents

- [🤖 Telegram Bot Blueprint (`@itsaorg/telegram-bot-blueprint`)](#-telegram-bot-blueprint-itsaorgtelegram-bot-blueprint)
  - [📑 Table of Contents](#-table-of-contents)
  - [📋 1. Requirements](#-1-requirements)
  - [🚀 2. Quick Start](#-2-quick-start)
  - [🧰 3. Init CLI Options](#-3-init-cli-options)
  - [🧱 4. What Is Inside](#-4-what-is-inside)
  - [💬 5. How a Message Flows](#-5-how-a-message-flows)
  - [🔀 6. Polling and Webhook](#-6-polling-and-webhook)
  - [🧠 7. Chat State in Redis](#-7-chat-state-in-redis)
  - [⚙️ 8. Environment](#️-8-environment)
  - [⌨️ 9. Everyday Commands](#️-9-everyday-commands)
  - [🐳 10. The Docker Image](#-10-the-docker-image)
  - [🚢 11. Releasing Your Bot](#-11-releasing-your-bot)
  - [🔒 12. Good Practices Built In](#-12-good-practices-built-in)
  - [🏗️ 13. Or Use It as a GitHub Template](#️-13-or-use-it-as-a-github-template)
  - [🙋 14. Help](#-14-help)
  - [🤝 15. Contributing](#-15-contributing)
  - [📄 16. License](#-16-license)

---

## 📋 1. Requirements

- Node.js 26 and npm
- Git
- Docker, for the local Redis and the image
- A bot token from [@BotFather](https://t.me/BotFather)
- Git Flow AVH, if you want the branch scripts (`npm run gf:*`)

On Windows, use Git Bash.

## 🚀 2. Quick Start

```bash
npx @itsaorg/telegram-bot-blueprint init my-bot
cd my-bot
cp .env.example .env            # then put your BOT_TOKEN in .env
npm run docker:redis:start
npm run dev
```

The CLI asks for the package name, description, author and GitHub repository (press Enter for each default), copies this blueprint at the tag that matches the CLI's version, gives the new project its identity, starts a git repository with `main` and `develop`, and runs `npm run setup`. `npm run dev` then long-polls Telegram: send `/start` to your bot and it answers.

```mermaid
flowchart LR
    A["🧑 npx @itsaorg/telegram-bot-blueprint init my-bot"] --> B["❓ name · description · author · repo"]
    B --> C["📄 copy files · set identity"] --> D["🌿 git: main + develop"] --> E["🧰 npm run setup"]
    E --> F["🔑 BOT_TOKEN in .env"] --> G["🟥 docker:redis:start"] --> H["▶️ npm run dev"]
```

Your bot is private: its `package.json` gets `"private": true`, and it is released as a container image, not an npm package.

## 🧰 3. Init CLI Options

| Option                          | What it does                                        |
| :------------------------------ | :-------------------------------------------------- |
| `-y`, `--yes`                   | Takes every default and asks nothing.               |
| `--name`, `--description`       | Sets the package name and description.              |
| `--author`, `--repo <o/r>`      | Sets the author and the GitHub repository.          |
| `--dry-run`                     | Shows what it would do and writes nothing.          |
| `--force`                       | Replaces files that differ from the blueprint.      |
| `--no-git`, `--no-install`      | Skips the git repository or `npm run setup`.        |
| `--ref <tag>`, `--source <dir>` | Uses another tag, or a local copy of the blueprint. |
| `-h`, `--help`                  | Lists every option.                                 |

Running it again in the same folder is safe: files that already match are skipped, and files you changed are kept unless you pass `--force`.

## 🧱 4. What Is Inside

| File            | What it does                                                                                                                                               |
| :-------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/bot.ts`    | `buildBot()`: grammY with `autoRetry` and `apiThrottler`, the `/start` command, and the entry point that picks polling or webhook. Add your commands here. |
| `src/server.ts` | The Fastify server: `/health`, `/metrics`, the `/ws` socket and a lazy Redis client.                                                                       |
| `src/index.ts`  | Re-exports `buildBot` and `buildServer`.                                                                                                                   |
| `Dockerfile`    | A two-stage `node:26-alpine` image that runs `dist/bot.js` as `node` on port `4002`.                                                                       |

## 💬 5. How a Message Flows

A command reaches the bot, the bot keeps the chat's step in Redis, and any product action is a call to your API. The API owns the data; the bot only formats the answer. Live updates can come back over your API's WebSocket.

```mermaid
sequenceDiagram
    autonumber
    actor U as 🧑 Telegram user
    participant T as ✈️ Telegram
    participant B as 🤖 Your bot
    participant R as 🟥 Redis
    participant A as ⚙️ Your API

    U->>T: /start
    T->>B: update
    B->>R: SET dialog:telegram:<id> "start" EX 600
    B->>T: sendMessage "The bot is online."
    U->>T: /profile
    T->>B: update
    B->>A: GET profile (HTTP)
    A-->>B: JSON
    B->>T: sendMessage (formatted)
```

## 🔀 6. Polling and Webhook

- **Local:** leave `BOT_MODE` unset and the bot long-polls Telegram. Run only one polling copy at a time, because Telegram gives each update to one poller.
- **Production:** set `BOT_MODE=webhook`. The server adds `POST /telegram/webhook` on `PORT` (`4002`), and Telegram posts to `https://<your host>/telegram/webhook`. Webhook mode can run as several copies.

```mermaid
flowchart TD
    START(["🚀 node dist/bot.js"]) --> MODE{"BOT_MODE = webhook?"}
    MODE -- "no (local)" --> POLL["🔁 long polling · one copy"]
    MODE -- "yes (production)" --> HOOK["🌐 POST /telegram/webhook · many copies"]
    POLL & HOOK --> STOP(["🛑 SIGINT / SIGTERM: clean shutdown"])
```

## 🧠 7. Chat State in Redis

A multi-step chat stores its current step under `dialog:telegram:<telegram user id>`. Every write sets a time-to-live (600 seconds for `/start`), so an abandoned chat cleans itself up. The key holds a step name, never an amount or a secret.

## ⚙️ 8. Environment

| Variable    | Local                    | Production                                       |
| :---------- | :----------------------- | :----------------------------------------------- |
| `BOT_TOKEN` | In `.env`                | A secret from your platform. Never committed.    |
| `BOT_MODE`  | unset (long polling)     | `webhook`                                        |
| `PORT`      | `4002`                   | `4002`                                           |
| `REDIS_URL` | `redis://127.0.0.1:6379` | Your Redis service, such as `redis://redis:6379` |
| `API_URL`   | `http://127.0.0.1:4001`  | Your API service, such as `http://api:4001`      |

`.env.example` lists them, and `.env` is git-ignored.

## ⌨️ 9. Everyday Commands

| Command                              | What it does                                                                |
| :----------------------------------- | :-------------------------------------------------------------------------- |
| `npm run docker:redis:start`         | Starts a local `redis:7-alpine` on `127.0.0.1:6379`.                        |
| `npm run dev`                        | Runs the bot with long polling and reloads on every change.                 |
| `npm run tsc:build` then `npm start` | Builds `dist/` and runs it.                                                 |
| `npm run check`                      | The full gate CI runs: typecheck, format, lint, layout, tests, build.       |
| `npm run docker:smoke`               | Builds the image, runs it in webhook mode, checks `/health` and `/metrics`. |
| `npm run docker:redis:stop`          | Removes the local Redis.                                                    |
| `npm run npm:deps:add -- <pkg>`      | Adds a dependency.                                                          |

Every tool runs through `npm run`. Your project's `.github/CONTRIBUTING.md` lists every script and the branch and release flow.

## 🐳 10. The Docker Image

The `build` stage installs, compiles `dist/` and drops the dev dependencies. The `runner` stage ships only what the bot needs, runs as the `node` user, exposes `4002` and health-checks `/health`.

## 🚢 11. Releasing Your Bot

A `v*` tag on `main` runs `.github/workflows/release.yml`. It runs `npm run check`, pushes the image to `ghcr.io/<owner>/<repo>:<tag>` and `:latest`, and creates the GitHub Release.

```bash
npm run gf:release:start -- 1.0.0
npm run changeset:version
npm run gf:release:publish
npm run gf:release:finish
npm run git:tag:version -- --push
```

Deploying the image stays a separate step that you choose.

## 🔒 12. Good Practices Built In

- **No database in the bot:** product data lives behind your API, so the bot stays stateless apart from short-lived chat steps in Redis.
- **The token stays secret:** `BOT_TOKEN` comes from the environment and is never logged.
- **One poller at a time:** production uses the webhook.
- **Large numbers:** if the bot shows token or money amounts, keep them as `bigint` in code and decimal strings on the wire. A JavaScript `number` is exact only up to 2⁵³.
- **No signing keys:** the bot never holds a wallet key or signs a transaction.

## 🏗️ 13. Or Use It as a GitHub Template

1. Open [itsaorg/telegram-bot-blueprint](https://github.com/itsaorg/telegram-bot-blueprint), click **Use this template**, tick **Include all branches**, and create a private repository.
2. Clone it and run `npm run setup`.
3. In `package.json`, set `name`, `description`, `repository`, `bugs` and `homepage`, set `"private": true`, and remove `bin`, `publishConfig` and `blueprint`. Delete the `cli/` folder.
4. Set the title in `NOTICE` and `.github/CITATION.cff`.

The init CLI does all of this for you, so it is the shorter path.

## 🙋 14. Help

- [How-to guides](.github/HOW-TO.md)
- [Support](.github/SUPPORT.md)
- [Security policy](.github/SECURITY.md)

## 🤝 15. Contributing

See [CONTRIBUTING](.github/CONTRIBUTING.md).

## 📄 16. License

[Apache-2.0](LICENSE). Please follow the [Code of Conduct](.github/CODE_OF_CONDUCT.md).
