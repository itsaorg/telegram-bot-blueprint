<!--
 Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 SPDX-License-Identifier: Apache-2.0
-->

# 🤖 Telegram Bot Blueprint (`@itsaorg/telegram-bot-blueprint`)

A GitHub template and an `npx` init CLI for a Telegram bot. It is derived from [`itsaorg/fastify-blueprint`](https://github.com/itsaorg/fastify-blueprint), which is derived from [`itsaorg/ts-blueprint`](https://github.com/itsaorg/ts-blueprint), and keeps its `.devenv`, Husky, Changesets, Git Flow scripts and `npm run check`.

The bot is a **stateless channel adapter**. It holds no database connection and no product logic. Product actions are HTTP calls to your API service at `API_URL`. Multi-step chats keep their dialog in Redis (`redis:7-alpine`) under `dialog:telegram:<id>` with a TTL. Another channel, such as a Discord adapter, can call the same API routes.

---

## 📑 Table of Contents

- [🤖 Telegram Bot Blueprint (`@itsaorg/telegram-bot-blueprint`)](#-telegram-bot-blueprint-itsaorgtelegram-bot-blueprint)
  - [📑 Table of Contents](#-table-of-contents)
  - [⚡ 0. Quick Start With the Init CLI](#-0-quick-start-with-the-init-cli)
  - [🌳 1. Where the Template Sits](#-1-where-the-template-sits)
  - [🗺️ 2. Where the Bot Runs](#️-2-where-the-bot-runs)
  - [🧱 3. What Is Inside](#-3-what-is-inside)
  - [💬 4. How a Message Flows](#-4-how-a-message-flows)
  - [🔀 5. Polling and Webhook](#-5-polling-and-webhook)
  - [🧠 6. Dialog State in Redis](#-6-dialog-state-in-redis)
  - [🔒 7. Rules the Bot Keeps](#-7-rules-the-bot-keeps)
  - [💰 8. Amounts](#-8-amounts)
  - [⚙️ 9. Environment](#️-9-environment)
  - [🌱 10. Creating a Bot From It](#-10-creating-a-bot-from-it)
  - [🧭 11. Scripts](#-11-scripts)
  - [🐳 12. Image and Smoke Run](#-12-image-and-smoke-run)
  - [🧪 13. Tests and CI](#-13-tests-and-ci)
  - [🚀 14. Release](#-14-release)
  - [🌿 15. Git Flow](#-15-git-flow)
  - [📁 16. Layout](#-16-layout)

---

## ⚡ 0. Quick Start With the Init CLI

```bash
npx @itsaorg/telegram-bot-blueprint my-bot
```

The CLI asks for the name, description, author and GitHub repository, then downloads this template at the tag that matches the CLI's version. It copies the files, sets the identity in `package.json`, `NOTICE` and `CITATION.cff`, starts a git repository on `develop`, and runs `npm run setup`. A bot made from it is private: its `package.json` gets `"private": true`, and its release is a container image, not an npm package.

Running it again in the same folder is safe. Files that already match are left alone, files you changed are kept, and `--force` overwrites them. `--yes` takes the defaults, `--dry-run` writes nothing, and `--no-git` or `--no-install` skip those steps.

```mermaid
flowchart LR
    A["🧑 npx @itsaorg/telegram-bot-blueprint my-bot"] --> B["❓ name · description · author · repo"]
    B --> C["⬇️ clone v&lt;version&gt;"] --> D["📄 copy files · set identity"]
    D --> E["🌿 git init · develop"] --> F["🧰 npm run setup"] --> G["✅ npm run check"]
```

The CLI in `cli/` is compiled from `ts-blueprint`'s `src/cli` with `npm run cli:export` there. It is not edited in this repository.

## 🌳 1. Where the Template Sits

The blueprint gives the tooling, fastify-blueprint gives the service, and this template adds the Telegram adapter. A bot is created from it with the init CLI or GitHub **Use this template**.

```mermaid
flowchart LR
    BP["📦 itsaorg/ts-blueprint<br/>.devenv · Husky · Changesets · Git Flow"]:::blueprint
    FST["⚡ itsaorg/fastify-blueprint<br/>health · metrics · ws · Redis"]:::template
    BOT["🤖 itsaorg/telegram-bot-blueprint<br/>grammY adapter, no database"]:::template
    TG["💬 your bot<br/>:4002 · Redis only"]:::service
    DSC["🎮 Discord adapter<br/>later, same API routes"]:::later

    BP --> FST --> BOT --> TG
    BOT -. "same pattern" .-> DSC

    classDef blueprint fill:#ede9fe,stroke:#7c3aed,color:#3b0764
    classDef template fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef service fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef later fill:#f1f5f9,stroke:#64748b,color:#334155,stroke-dasharray:4 3
```

## 🗺️ 2. Where the Bot Runs

A typical deployment runs the bot as a container beside your API. Telegram reaches it through a reverse proxy, it reaches Redis by its service name, and it never talks to a database.

```mermaid
flowchart TB
    TGAPI["✈️ Telegram Bot API"]:::external
    subgraph EDGE["Edge"]
        NGX["🌐 reverse proxy<br/>bot.example.com"]:::edge
    end
    subgraph CORE["App host"]
        BOT["🤖 bot :4002"]:::service
        API["⚙️ API :4001"]:::service
    end
    subgraph DATA["Data host"]
        RDS[("🟥 redis:7-alpine<br/>dialog:telegram:*")]:::data
        MDB[("🍃 database<br/>no access from the bot")]:::off
    end
    PROM["📊 Prometheus"]:::monitor

    TGAPI -- "POST /telegram/webhook" --> NGX --> BOT
    BOT -- "HTTP · WS" --> API
    BOT --> RDS
    API --> MDB
    PROM -. "GET /metrics" .-> BOT

    classDef external fill:#e0e7ff,stroke:#4f46e5,color:#312e81
    classDef edge fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef service fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef data fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef off fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3
    classDef monitor fill:#fce7f3,stroke:#db2777,color:#831843
```

## 🧱 3. What Is Inside

| File            | What it does                                                                                                        |
| :-------------- | :------------------------------------------------------------------------------------------------------------------ |
| `src/server.ts` | The Fastify service from `fastify-blueprint`, unchanged: `/health`, `/metrics`, the `/ws` socket and a lazy Redis.  |
| `src/bot.ts`    | `buildBot()`: grammY with `autoRetry` and `apiThrottler`, `/start`, and the entry point that picks poll or webhook. |
| `src/index.ts`  | Re-exports `buildBot` and `buildServer` for tests and TypeDoc.                                                      |
| `Dockerfile`    | Multi-stage `node:26-alpine` image. Runs `dist/bot.js` as `node`, exposes `4002`, and health-checks `/health`.      |

```mermaid
flowchart LR
    ENTRY["▶️ dist/bot.js entry"]:::entry
    BB["🤖 buildBot()<br/>grammY · autoRetry · apiThrottler"]:::bot
    BS["⚡ buildServer()<br/>/health · /metrics · /ws"]:::server
    CMD["/start handler"]:::bot
    R[("🟥 Redis client<br/>lazyConnect")]:::data
    HOOK["POST /telegram/webhook"]:::server

    ENTRY --> BB & BS
    BB --> CMD --> R
    BS --> HOOK
    HOOK -. "webhookCallback(bot)" .-> BB

    classDef entry fill:#ede9fe,stroke:#7c3aed,color:#3b0764
    classDef bot fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef server fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef data fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```

## 💬 4. How a Message Flows

A user's command reaches the bot, the bot keeps the chat step in Redis, and any product action is a call to your API. The API owns the data; the bot only formats the answer. Live updates (an activity closing, a balance change) come back over the API's WebSocket.

```mermaid
sequenceDiagram
    autonumber
    actor U as 🧑 Telegram user
    participant T as ✈️ Telegram
    participant B as 🤖 telegram-bot
    participant R as 🟥 Redis
    participant A as ⚙️ API service

    U->>T: /start
    T->>B: POST /telegram/webhook (update)
    B->>R: SET dialog:telegram:<id> "start" EX 600
    B->>T: sendMessage "The bot is online."
    T-->>U: reply
    U->>T: /profile (a later command)
    T->>B: update
    B->>A: GET profile route (HTTP)
    A-->>B: profile JSON, amounts as strings
    B->>T: sendMessage (formatted)
    A--)B: WS event (activity closed)
    B->>T: sendMessage (notification)
```

## 🔀 5. Polling and Webhook

- **Local:** `BOT_MODE` stays unset and the bot long-polls Telegram. I never run more than one long-polling copy, because Telegram hands each update to one poller only.
- **Production:** `BOT_MODE=webhook`. The Fastify server adds `POST /telegram/webhook` and listens on `PORT` (`4002`). Telegram posts to `https://<your host>/telegram/webhook`. Webhook mode is the only mode that may run as several copies.

```mermaid
flowchart TD
    START(["🚀 node dist/bot.js"]):::entry
    MODE{"BOT_MODE = webhook?"}:::decide
    POLL["🔁 bot.start()<br/>long polling · one copy only"]:::local
    HOOK["🌐 app.post /telegram/webhook<br/>app.listen :4002 · many copies OK"]:::prod
    STOP(["🛑 SIGINT / SIGTERM<br/>bot.stop · app.close · redis.disconnect"]):::stop

    START --> MODE
    MODE -- "no (local)" --> POLL --> STOP
    MODE -- "yes (production)" --> HOOK --> STOP

    classDef entry fill:#ede9fe,stroke:#7c3aed,color:#3b0764
    classDef decide fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef local fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef prod fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef stop fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
```

## 🧠 6. Dialog State in Redis

A multi-step chat stores its current step under `dialog:telegram:<telegram user id>`. Every write sets a TTL (600 seconds for `/start`), so an abandoned chat cleans itself up. An update without `from.id` writes nothing. The key holds a step name, never an amount or a secret.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Empty: no key
    Empty --> Step: /start · SET … EX 600
    Step --> Step: next command · SET … EX 600
    Step --> Empty: TTL expires
    Step --> Empty: dialog done · DEL
    Empty --> Empty: update without from.id (skipped)

    classDef empty fill:#f1f5f9,stroke:#64748b,color:#334155
    classDef step fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    class Empty empty
    class Step step
```

## 🔒 7. Rules the Bot Keeps

```mermaid
flowchart LR
    BOT["🤖 telegram-bot"]:::bot
    R1["🚫 No MongoDB<br/>MONGO_URL stays unset"]:::rule
    R2["🔁 Product logic is an API call<br/>never a copy"]:::rule
    R3["🔑 BOT_TOKEN from env or Swarm secret<br/>never committed or logged"]:::rule
    R4["🧍 One poller at a time<br/>production uses the webhook"]:::rule
    R5["🔐 No signing key<br/>non-custodial"]:::rule
    R6["💯 Amounts are bigint or strings<br/>never number"]:::rule

    BOT --- R1 & R2 & R3 & R4 & R5 & R6

    classDef bot fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef rule fill:#fce7f3,stroke:#db2777,color:#831843
```

## 💰 8. Amounts

Commands such as `/price` and `/reserves` show values that come from the API. Every token or TRX amount is a `bigint` in TypeScript and a decimal string on the wire, never a JavaScript `number`: raw token balances easily pass 2⁵³ (a 6-decimal token with a large supply reaches about 2.4 × 10²⁶). TRX base units (`sun`) and token base units stay separate helpers. The bot never holds a key and never signs a transaction.

```mermaid
flowchart LR
    API["⚙️ API JSON<br/>&quot;240000000000000000000000000&quot;"]:::wire
    PARSE["BigInt(value)"]:::code
    TRX["toSun · TRX (6 dp)"]:::trx
    TOK["toTokenBase · token (6 dp)"]:::token
    FMT["format for the chat<br/>string, no float"]:::code
    NO["❌ Number(value)<br/>loses precision"]:::bad

    API --> PARSE --> TRX & TOK --> FMT
    API -. "never" .-> NO

    classDef wire fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef code fill:#ede9fe,stroke:#7c3aed,color:#3b0764
    classDef trx fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef token fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef bad fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3
```

## ⚙️ 9. Environment

| Variable    | Local                     | Production                                         |
| :---------- | :------------------------ | :------------------------------------------------- |
| `BOT_TOKEN` | From your shell or `.env` | A Swarm secret. Never committed, logged or pasted. |
| `BOT_MODE`  | unset (long polling)      | `webhook`                                          |
| `PORT`      | `4002`                    | `4002`                                             |
| `REDIS_URL` | `redis://127.0.0.1:6379`  | `redis://redis:6379` (your Redis service name)     |
| `API_URL`   | `http://127.0.0.1:4001`   | `http://api:4001` (your API service name)          |
| `MONGO_URL` | unset                     | unset: the adapter has no database                 |

`.env.example` lists them. `.env` is git-ignored.

```mermaid
flowchart LR
    subgraph LOCAL["💻 Local"]
        ENV[".env (git-ignored)"]:::local
        RL[("blueprint-redis<br/>127.0.0.1:6379")]:::data
    end
    subgraph PROD["🐳 production stack"]
        SEC["🔑 Swarm secret BOT_TOKEN"]:::prod
        STK["stack env<br/>BOT_MODE · PORT · REDIS_URL · API_URL"]:::prod
    end
    APP["🤖 process.env"]:::app

    ENV --> APP
    RL -.-> APP
    SEC --> APP
    STK --> APP

    classDef local fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef prod fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef data fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef app fill:#fef3c7,stroke:#d97706,color:#78350f
```

## 🌱 10. Creating a Bot From It

```mermaid
flowchart LR
    A["1️⃣ npx @itsaorg/telegram-bot-blueprint my-bot<br/>or Use this template"]:::step
    B["2️⃣ Set BOT_TOKEN and API_URL"]:::step
    C["3️⃣ npm run docker:redis:start<br/>npm run dev"]:::step
    D["4️⃣ Add commands<br/>each calls your API"]:::step
    E["5️⃣ npm run check<br/>npm run docker:smoke"]:::step
    F["6️⃣ v0.1.0 release<br/>image on ghcr.io"]:::done

    A --> B --> C --> D --> E --> F

    classDef step fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef done fill:#dcfce7,stroke:#16a34a,color:#14532d
```

The init CLI sets the identity and makes the bot private. Without it, rename the package in `package.json`, `NOTICE` and `CITATION.cff`, set `"private": true`, and remove `bin`, `publishConfig`, `blueprint` and `cli/`. The bot's image becomes `ghcr.io/<owner>/<repo>`.

## 🧭 11. Scripts

| Script                                                                                              | What it does                                                                                                                                                                     |
| :-------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run setup`                                                                                     | `npm clean-install`, hooks, Git Flow, then `npm run check`.                                                                                                                      |
| `npm run check`                                                                                     | The full gate, same as CI: typecheck, format, lint, layout, tests, build. Needs no Docker.                                                                                       |
| `npm run dev`                                                                                       | `tsx watch src/bot.ts`: long polling with reload. Start Redis first.                                                                                                             |
| `npm run start`                                                                                     | Runs the built `dist/bot.js`.                                                                                                                                                    |
| `npm run docker:redis:start`                                                                        | Starts `redis:7-alpine` as `blueprint-redis` on `127.0.0.1:6379`. Leave it up to watch it in Docker.                                                                             |
| `npm run docker:redis:stop`                                                                         | Removes `blueprint-redis`.                                                                                                                                                       |
| `npm run docker:smoke`                                                                              | Builds the image as `blueprint-smoke`, runs it in webhook mode on `4002`, checks `/health` and `/metrics`.                                                                       |
| `npm run npm:deps:add -- <pkg>`                                                                     | Adds a dependency to `package.json` and `package-lock.json`.                                                                                                                     |
| `npm run gh:repo:create -- <owner>/<name> --template`                                               | Creates the private repo, pushes `main` and `develop`, marks it a template.                                                                                                      |
| `npm run gh:repo:rename -- <new-name>`                                                              | Renames the GitHub repository and points `origin` at it.                                                                                                                         |
| `npm run git:tag:verify -- <tag>`                                                                   | Fails unless the tag equals `v` + the `package.json` version.                                                                                                                    |
| `npm run gf:release:backmerge`                                                                      | After a release, merges `main` back into `develop` through a pull request.                                                                                                       |
| `npm run gh:release:status -- [vX.Y.Z] [--watch]`                                                   | Reports the `release.yml` run, the GitHub Release and the GHCR image tag for a version.                                                                                          |
| `npm run gh:pr:dependabot -- list` · `npm run gh:pr:dependabot -- merge <n> [--review-file <path>]` | Lists open Dependabot pull requests, or reviews one, asks Dependabot to rebase when it is behind, waits for green checks and merges it with a merge commit, deleting the branch. |

```mermaid
flowchart TB
    subgraph DAILY["🛠️ Daily"]
        S1["setup"]:::daily
        S2["dev"]:::daily
        S3["check"]:::daily
    end
    subgraph DOCKER["🐳 Docker Desktop"]
        S4["docker:redis:start / stop"]:::docker
        S5["docker:smoke"]:::docker
    end
    subgraph FLOW["🌿 Git Flow"]
        S6["gf:feature:start · publish · finish"]:::flow
        S7["gf:release:start · publish · finish"]:::flow
        S8["git:tag:version · git:tag:verify"]:::flow
        S9["gf:release:backmerge · gh:release:status"]:::flow
    end
    subgraph REPO["🏗️ Repository"]
        S10["gh:repo:create · gh:repo:rename"]:::repo
        S11["npm:deps:add"]:::repo
    end
    S2 -. "needs" .-> S4

    classDef daily fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef docker fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef flow fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef repo fill:#ede9fe,stroke:#7c3aed,color:#3b0764
```

## 🐳 12. Image and Smoke Run

The image builds `dist/` with dev dependencies (`npm clean-install --ignore-scripts`, because `prepare` needs `.devenv/`), then ships only `dist/`, the production `node_modules` and `package.json`, running as `node`. `npm run docker:smoke` proves it boots on its own.

```mermaid
sequenceDiagram
    autonumber
    participant S as 🧭 docker:smoke
    participant D as 🐳 Docker Desktop
    participant C as 🤖 blueprint-smoke container

    S->>D: build -t blueprint-smoke .
    S->>D: run -p 4002:4002 BOT_MODE=webhook BOT_TOKEN=placeholder
    D->>C: node dist/bot.js
    loop until ready (30 tries)
        S->>C: GET /health
    end
    C-->>S: 200 { "ok": true }
    S->>C: GET /metrics
    C-->>S: Prometheus text
    S->>D: rm -f blueprint-smoke
```

## 🧪 13. Tests and CI

| Folder               | What it covers                                                                     |
| :------------------- | :--------------------------------------------------------------------------------- |
| `tests/unit/`        | The server routes and `buildBot()`, with no network.                               |
| `tests/consumer/`    | The public entry and the `package.json` fields.                                    |
| `tests/integration/` | `/start` against a live Redis when `REDIS_URL` is set. Telegram is answered local. |
| `tests/devenv/`      | The `.devenv` helpers.                                                             |

```mermaid
flowchart LR
    PR["🔀 push or pull request<br/>main · develop"]:::trigger
    SETUP["🧰 setup<br/>.nvmrc · npm clean-install"]:::step
    CHECK["✅ npm run check<br/>tsc · prettier · eslint · layout · vitest · build"]:::step
    SMOKE["🐳 npm run docker:smoke"]:::step
    OK(["🟢 mergeable"]):::ok

    PR --> SETUP --> CHECK --> SMOKE --> OK

    classDef trigger fill:#ede9fe,stroke:#7c3aed,color:#3b0764
    classDef step fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef ok fill:#dcfce7,stroke:#16a34a,color:#14532d
```

## 🚀 14. Release

A bot ships a private Docker image, never an npm package. This template repository also publishes `@itsaorg/telegram-bot-blueprint` (the init CLI) to npm in the same release run, only when `cli/main.js` exists, so a bot made from it skips that step.

1. `npm run gf:release:start -- <x.y.z>` from a clean `develop`, then `npm run changeset:version` and commit.
2. `npm run gf:release:publish` opens the release pull request into `main`. After CI, `npm run gf:release:finish -- --allow-unapproved --merge` merges it.
3. On `main`, `npm run git:tag:version -- --push` pushes `v<x.y.z>`. `release.yml` runs `git:tag:verify`, `check` and `docker:smoke`, pushes `ghcr.io/<owner>/<repo>:v<x.y.z>` and `:latest` with OCI labels, and creates the GitHub Release.
4. `npm run gh:release:status -- --watch` waits for `release.yml` and confirms the run, the GitHub Release and the image tag.
5. `npm run gf:release:backmerge` merges `main` back into `develop` with a merge commit, so develop carries the version and the changelog.

```mermaid
sequenceDiagram
    autonumber
    participant M as 🧑 maintainer
    participant G as 🐙 GitHub
    participant W as 🚀 release.yml
    participant R as 📦 ghcr.io

    M->>G: gf:release:start · changeset:version · gf:release:publish
    G-->>M: release PR into main, CI green
    M->>G: gf:release:finish (merge commit)
    M->>G: git:tag:version --push (v x.y.z)
    G->>W: tag push
    W->>W: git:tag:verify · check · docker:smoke
    W->>W: npm:release (template only)
    W->>R: push :vX.Y.Z and :latest (OCI labels)
    W->>G: GitHub Release with notes
    M->>G: gf:release:backmerge (main → develop PR, merge commit)
```

## 🌿 15. Git Flow

Every change starts from an issue, lands on `develop` through a feature branch and a pull request merged with a merge commit, and reaches `main` through a release. Only `main` and `develop` stay.

```mermaid
gitGraph
    commit id: "Initial commit"
    branch develop
    checkout develop
    branch feature/7-docs
    checkout feature/7-docs
    commit id: "docs: diagrams"
    checkout develop
    merge feature/7-docs id: "PR merge"
    branch release/0.1.0
    checkout release/0.1.0
    commit id: "chore: version 0.1.0"
    checkout main
    merge release/0.1.0 id: "v0.1.0" tag: "v0.1.0"
    checkout develop
    merge main id: "back-merge"
```

## 📁 16. Layout

```text
cli/                      # the init CLI, exported from ts-blueprint (do not edit)
src/
├── server.ts             # Fastify: /health, /metrics, /ws, lazy Redis
├── bot.ts                # grammY bot and the poll-or-webhook entry point
└── index.ts              # re-exports for tests and TypeDoc
tests/
├── unit/                 # server and bot, no network
├── consumer/             # the public entry and package.json fields
├── integration/          # /start against a live Redis (REDIS_URL)
└── devenv/               # .devenv helper tests
.devenv/tools/
├── docker/               # redis/run.mjs and smoke/run.mjs
├── gh/repo/              # create.mjs and rename.mjs
├── git/verify-tag.mjs    # the release tag check
└── git-flow/release/     # start, publish, finish and backmerge
.github/workflows/        # ci.yml and release.yml
docs/                     # TypeDoc, rebuilt by npm run docify:typedoc
Dockerfile                # node:26-alpine, port 4002
```

```mermaid
flowchart LR
    SRC["📂 src/"]:::src --> DIST["🏗️ dist/<br/>tsc:build"]:::build --> IMG["🐳 image<br/>runner stage"]:::img
    TESTS["🧪 tests/"]:::test -. "vitest" .-> SRC
    DEV["🧰 .devenv/"]:::tool -. "npm run …" .-> SRC
    WF["⚙️ .github/workflows/"]:::tool -. "CI · release" .-> IMG

    classDef src fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef build fill:#e0f2fe,stroke:#0284c7,color:#0c4a6e
    classDef img fill:#fee2e2,stroke:#dc2626,color:#7f1d1d
    classDef test fill:#dcfce7,stroke:#16a34a,color:#14532d
    classDef tool fill:#ede9fe,stroke:#7c3aed,color:#3b0764
```

The template's `package.json` has `"blueprint": { "private": true }`, so every bot made from it is private and keeps everything else.
