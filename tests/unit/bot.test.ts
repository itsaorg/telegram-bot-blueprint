/*
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * SPDX-License-Identifier: Apache-2.0
 */

import { afterEach, describe, expect, it } from "vitest";
import { buildBot } from "../../src/bot.js";

describe("buildBot", () => {
  const saved = process.env.BOT_TOKEN;

  afterEach(() => {
    if (saved === undefined) delete process.env.BOT_TOKEN;
    else process.env.BOT_TOKEN = saved;
  });

  it("builds the bot and its Redis client without calling Telegram", () => {
    process.env.BOT_TOKEN = "000000:unit-placeholder";
    const { bot, redis } = buildBot();
    expect(bot.token).toBe("000000:unit-placeholder");
    expect(bot.isInited()).toBe(false);
    redis.disconnect();
  });

  it("refuses to start without BOT_TOKEN", () => {
    delete process.env.BOT_TOKEN;
    expect(() => buildBot()).toThrow(/token/i);
  });
});
