/** ==============================================================
 * 🤖 Telegram channel adapter
 * ---------------------------------------------------------------
 * The grammY bot every Telegram service made from this blueprint starts as:
 * auto-retry and the throttler on the Bot API, the /start
 * command, and dialog state in Redis under dialog:telegram:<id>
 * with a TTL. Product actions are HTTP calls to your API service at
 * API_URL. There is no MongoDB connection. Locally BOT_MODE is
 * unset and the bot long-polls (one copy only); production sets
 * BOT_MODE=webhook and Telegram posts to /telegram/webhook.
 *
 * HOW TO RUN:
 *   npm run docker:redis:start && npm run dev
 *   npm run tsc:build && npm start
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

import { Bot, webhookCallback } from "grammy";
import { autoRetry } from "@grammyjs/auto-retry";
import { apiThrottler } from "@grammyjs/transformer-throttler";
import { Redis } from "ioredis";
import { pathToFileURL } from "node:url";
import { buildServer } from "./server.js";

/** Seconds a dialog step stays in Redis before the chat starts over. */
const DIALOG_TTL_SECONDS = 600;

/**
 * Builds the grammY bot and the Redis client that holds its dialogs.
 *
 * Nothing connects at build time: Telegram is called on the first update or
 * `bot.start()`, and Redis on the first command.
 *
 * @returns The bot and its Redis client.
 * @throws When BOT_TOKEN is unset or empty.
 *
 * @example
 * ```ts
 * const { bot } = buildBot();
 * await bot.start();
 * ```
 */
export function buildBot(): { bot: Bot; redis: Redis } {
  const bot = new Bot(process.env.BOT_TOKEN ?? "");
  bot.api.config.use(autoRetry()).use(apiThrottler());
  const redis = new Redis(process.env.REDIS_URL ?? "redis://127.0.0.1:6379", {
    lazyConnect: true,
  });
  redis.on("error", (error: Error) => {
    console.error("redis error", error.message);
  });
  bot.command("start", async (ctx) => {
    const id = ctx.from?.id;
    if (id === undefined) return;
    await redis.set(`dialog:telegram:${String(id)}`, "start", "EX", DIALOG_TTL_SECONDS);
    await ctx.reply("The bot is online.");
  });
  return { bot, redis };
}

const entry = process.argv[1];
if (entry !== undefined && import.meta.url === pathToFileURL(entry).href) {
  const { bot, redis } = buildBot();
  const app = await buildServer();
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => {
      void Promise.allSettled([bot.stop(), app.close()]).then(() => {
        redis.disconnect();
        process.exit(0);
      });
    });
  }
  if (process.env.BOT_MODE === "webhook") {
    app.post("/telegram/webhook", webhookCallback(bot, "fastify"));
    await app.listen({ port: Number(process.env.PORT ?? 4002), host: "0.0.0.0" });
  } else {
    await bot.start();
  }
}
