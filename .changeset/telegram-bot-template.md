---
"com-udawg-tpl-bot-telegram": minor
---

I add the Telegram channel adapter template on top of `com-udawg-tpl-fastify`: grammY with auto-retry and the throttler, `/start` dialog state in Redis under `dialog:telegram:<id>` with a TTL, long polling locally and the `/telegram/webhook` route in production, the `node:26-alpine` image on port 4002, and the `docker:redis:start`, `docker:redis:stop` and `gh:repo:create` scripts.
