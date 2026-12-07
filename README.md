<!--
 Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 SPDX-License-Identifier: Apache-2.0
-->

# 🤖 UpDawg Telegram Bot Template (`com-udawg-tpl-bot-telegram`)

This is the GitHub template I use to create `com-udawg-telegram-bot` (`telegram-bot.udawg.com`). Until v0.1.0 it was named `com-udawg-tpl-bot`; GitHub still redirects that name. It is derived from `com-udawg-tpl-fastify`, which is derived from [`itsaorg/ts-blueprint`](https://github.com/itsaorg/ts-blueprint), and keeps its `.devenv`, Husky, Changesets, Git Flow scripts and `npm run check`.

The bot is a **stateless channel adapter**. It holds no MongoDB connection and no product logic. Profile, points, the imported balance, and activity create, join, and close are HTTP calls to `com-udawg-api` at `API_URL`. Multi-step chats keep their dialog in Redis (`redis:7-alpine`) under `dialog:telegram:<id>` with a TTL. A later Discord adapter calls the same API routes.

---

## 📑 Table of Contents

- [🤖 UpDawg Telegram Bot Template (`com-udawg-tpl-bot-telegram`)](#-updawg-telegram-bot-template-com-udawg-tpl-bot-telegram)
  - [📑 Table of Contents](#-table-of-contents)
  - [🧱 1. What Is Inside](#-1-what-is-inside)
  - [🔀 2. Polling and Webhook](#-2-polling-and-webhook)
  - [⚙️ 3. Environment](#️-3-environment)
  - [💰 4. Amounts](#-4-amounts)
  - [🧭 5. Scripts](#-5-scripts)
  - [📁 6. Layout](#-6-layout)
  - [🚀 7. Release](#-7-release)

---

## 🧱 1. What Is Inside

| File            | What it does                                                                                                           |
| :-------------- | :--------------------------------------------------------------------------------------------------------------------- |
| `src/server.ts` | The Fastify service from `com-udawg-tpl-fastify`: `/health`, `/metrics` (Prometheus), the `/ws` socket and Redis.      |
| `src/bot.ts`    | The grammY bot with `autoRetry` and `apiThrottler`, the `/start` command, and the entry point that picks poll or hook. |
| `Dockerfile`    | Multi-stage `node:26-alpine` image. Runs `dist/bot.js` as `node`, exposes `4002`, and health-checks `/health`.         |

## 🔀 2. Polling and Webhook

- **Local:** `BOT_MODE` stays unset and the bot long-polls Telegram. I never run more than one long-polling copy, because Telegram hands each update to one poller only.
- **Production:** `BOT_MODE=webhook`. The Fastify server adds `POST /telegram/webhook` and listens on `PORT` (`4002`). Telegram posts to `https://telegram-bot.udawg.com/telegram/webhook` through Cloudflare and NGINX. Webhook mode is the only mode that may run as several copies.

The service runs in stack `udawg-core` on `com-udawg-core-vps-1` and reaches Redis by its Swarm name `com-udawg-redis` on `udawg-net`.

## ⚙️ 3. Environment

| Variable    | Local                    | Production                                         |
| :---------- | :----------------------- | :------------------------------------------------- |
| `BOT_TOKEN` | From my shell or `.env`  | A Swarm secret. Never committed, logged or pasted. |
| `BOT_MODE`  | unset (long polling)     | `webhook`                                          |
| `PORT`      | `4002`                   | `4002`                                             |
| `REDIS_URL` | `redis://127.0.0.1:6379` | `redis://com-udawg-redis:6379`                     |
| `API_URL`   | `http://127.0.0.1:4001`  | `http://com-udawg-api:4001`                        |
| `MONGO_URL` | unset                    | unset: the adapter has no database                 |

`.env.example` lists them. `.env` is git-ignored.

## 💰 4. Amounts

Commands such as `/price` and `/reserves` show values that come from the API. Every token or TRX amount is a `bigint` in TypeScript and a decimal string on the wire, never a JavaScript `number`. TRX base units (`sun`, `toSun`) and UDAWG base units (`toUdawgBase`, 6 decimals) stay separate helpers from `@udawgorg/core`. The bot never holds a key and never signs a transaction.

## 🧭 5. Scripts

| Script                                                | What it does                                                                                           |
| :---------------------------------------------------- | :----------------------------------------------------------------------------------------------------- |
| `npm run setup`                                       | `npm clean-install`, hooks, Git Flow, then `npm run check`.                                            |
| `npm run check`                                       | The full gate, same as CI: typecheck, format, lint, layout, tests, build. Needs no Docker.             |
| `npm run dev`                                         | `tsx watch src/bot.ts`: long polling with reload. Start Redis first.                                   |
| `npm run start`                                       | Runs the built `dist/bot.js`.                                                                          |
| `npm run docker:redis:start`                          | Starts `redis:7-alpine` as `udawg-redis` on `127.0.0.1:6379`. Leave it up to watch it in Docker.       |
| `npm run docker:redis:stop`                           | Removes `udawg-redis`.                                                                                 |
| `npm run docker:smoke`                                | Builds the image as `udawg-smoke`, runs it in webhook mode on `4002`, checks `/health` and `/metrics`. |
| `npm run npm:deps:add -- <pkg>`                       | Adds a dependency to `package.json` and `package-lock.json`.                                           |
| `npm run gh:repo:rename -- <new-name>`                | Renames the GitHub repository and points `origin` at it.                                               |
| `npm run gh:repo:create -- <owner>/<name> --template` | Creates the private repo, pushes `main` and `develop`, marks it a template.                            |

The Redis test in `tests/integration/` runs when `REDIS_URL` is set, for example after `npm run docker:redis:start`. It answers every Bot API call locally, so it never reaches Telegram.

## 📁 6. Layout

```text
src/
├── server.ts             # Fastify: /health, /metrics, /ws, Redis
├── bot.ts                # grammY bot and the poll-or-webhook entry point
└── index.ts              # re-exports for tests and TypeDoc
tests/
├── unit/                 # server and bot, no network
├── consumer/             # the public entry and package.json fields
├── integration/          # /start against a live Redis (REDIS_URL)
└── devenv/               # .devenv helper tests
.devenv/tools/docker/     # redis/run.mjs and smoke/run.mjs
docs/                     # TypeDoc, rebuilt by npm run docify:typedoc
Dockerfile                # node:26-alpine, port 4002
```

## 🚀 7. Release

The template ships a private Docker image, never an npm package.

1. `npm run gf:release:start -- <x.y.z>` from a clean `develop`, then `npm run changeset:version` and commit.
2. `npm run gf:release:publish` opens the release pull request into `main`. After CI, `npm run gf:release:finish -- --allow-unapproved --merge` merges it.
3. On `main`, `npm run git:tag:version -- --push` pushes `v<x.y.z>`. `release.yml` runs `git:tag:verify`, `check` and `docker:smoke`, pushes `ghcr.io/udawgorg/<repo>:v<x.y.z>` and `:latest` with OCI labels, and creates the GitHub Release.
4. `npm run gf:release:backmerge` merges `main` back into `develop` with a merge commit, so develop carries the version and the changelog.

The template stays `"private": true`. `com-udawg-telegram-bot` renames the package and keeps everything else.
