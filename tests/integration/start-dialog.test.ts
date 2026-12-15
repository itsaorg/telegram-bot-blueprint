/*
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from "vitest";
import type { Update } from "grammy/types";
import { buildBot } from "../../src/bot.js";

const redisUrl = process.env.REDIS_URL;

/**
 * Runs only when REDIS_URL points at a live Redis, for example after
 * `npm run docker:redis:start`. Telegram is never called: a transformer
 * answers every Bot API request locally.
 */
describe.skipIf(!redisUrl)("/start against a live Redis", () => {
  it("stores the dialog key with a TTL and replies", async () => {
    process.env.BOT_TOKEN = "000000:integration-placeholder";
    const { bot, redis } = buildBot();
    const sent: { method: string; payload: unknown }[] = [];
    // Only the fields grammY reads to match /start; the rest of getMe is not needed.
    bot.botInfo = {
      id: 1,
      is_bot: true,
      first_name: "Blueprint",
      username: "blueprint_test_bot",
    } as typeof bot.botInfo;
    bot.api.config.use((_prev, method, payload) => {
      sent.push({ method, payload });
      return Promise.resolve({ ok: true, result: true } as never);
    });
    const userId = 4242;
    const update: Update = {
      update_id: 1,
      message: {
        message_id: 1,
        date: 0,
        chat: { id: userId, type: "private", first_name: "Tester" },
        from: { id: userId, is_bot: false, first_name: "Tester" },
        text: "/start",
        entities: [{ type: "bot_command", offset: 0, length: 6 }],
      },
    };
    try {
      await bot.handleUpdate(update);
      const key = `dialog:telegram:${String(userId)}`;
      expect(await redis.get(key)).toBe("start");
      const ttl = await redis.ttl(key);
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(600);
      expect(sent).toHaveLength(1);
      expect(sent[0]?.method).toBe("sendMessage");
      await redis.del(key);
    } finally {
      redis.disconnect();
    }
  });
});
