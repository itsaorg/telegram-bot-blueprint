---
"@itsaorg/telegram-bot-blueprint": minor
---

I turned the template into the generic `@itsaorg/telegram-bot-blueprint`. It has itsaorg names and links, no UpDawg workspace rules in `.claude/`, and no project board settings. Local containers are `blueprint-redis` and `blueprint-smoke`. It uses the uniform ts-blueprint issue forms, PR template and labels, with branch slugs of at most 50 characters. Images go to the lowercased `ghcr.io/<owner>/<repo>`. It now ships the ts-blueprint init CLI in `cli/`, so `npx @itsaorg/telegram-bot-blueprint my-bot` scaffolds a private bot, and the release workflow publishes the template to npm.
