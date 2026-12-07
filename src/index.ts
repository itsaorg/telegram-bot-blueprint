/** ==============================================================
 * 📦 Bot entry
 * ---------------------------------------------------------------
 * Re-exports buildBot and buildServer for tests and TypeDoc. The
 * process entry is dist/bot.js (npm start, the Docker image).
 *
 * HOW TO RUN:
 *   import { buildBot, buildServer } from "./index.js";
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * The UpDawg Telegram channel adapter template.
 *
 * @packageDocumentation
 */
export { buildBot } from "./bot.js";
export { buildServer } from "./server.js";
