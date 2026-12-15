#!/usr/bin/env node

/** ==============================================================
 * 🧠 Local Redis
 * ---------------------------------------------------------------
 * Starts redis:7-alpine in Docker as blueprint-redis on
 * 127.0.0.1:6379, the same image the data stack runs, and waits
 * until it answers PING. The bot keeps its dialog keys
 * (`dialog:telegram:<id>`) here. Leave it running to watch it in
 * Docker Desktop; the Redis integration test uses it when
 * REDIS_URL is set. Nothing is persisted across restarts.
 *
 * HOW TO RUN:
 *   npm run docker:redis:start
 *   npm run docker:redis:stop
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm scripts `docker:redis:start` and `docker:redis:stop`.
 *
 * @module docker-redis
 */

import { spawnSync } from "node:child_process";
import { boxBanner, boxDone, logError, logOk, sleep } from "../../../lib/tool-lib.mjs";

const IMAGE = process.env.REDIS_IMAGE ?? "redis:7-alpine";
const NAME = "blueprint-redis";
const action = process.argv[2];

const docker = (args, stdio = "inherit") => spawnSync("docker", args, { stdio, encoding: "utf8" });
const ping = () => docker(["exec", NAME, "redis-cli", "ping"], "pipe").stdout?.trim() === "PONG";

if (action === "stop") {
  boxBanner(`▶️  docker:redis:stop — ${NAME}`);
  docker(["rm", "-f", NAME]);
  boxDone("docker:redis:stop");
} else if (action === "start") {
  boxBanner(`▶️  docker:redis:start — ${IMAGE} as ${NAME}`);
  if (ping()) {
    logOk(`${NAME} already answers on 127.0.0.1:6379`);
    boxDone("docker:redis:start");
    process.exit(0);
  }
  docker(["rm", "-f", NAME], "ignore");
  const args = ["run", "-d", "--name", NAME, "-p", "127.0.0.1:6379:6379", "--restart", "no", IMAGE];
  if (docker(args).status !== 0) {
    logError("docker run failed: is Docker Desktop running?");
    process.exit(1);
  }
  const deadline = Date.now() + 30_000;
  while (!ping()) {
    if (Date.now() > deadline) {
      logError(`${NAME} did not answer within 30 s: docker logs ${NAME}`);
      process.exit(1);
    }
    await sleep(500);
  }
  logOk(`${NAME} is up on redis://127.0.0.1:6379`);
  boxDone("docker:redis:start");
} else {
  logError("usage: node .devenv/tools/docker/redis/run.mjs start|stop");
  process.exit(1);
}
