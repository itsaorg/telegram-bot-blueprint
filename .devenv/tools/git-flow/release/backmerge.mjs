#!/usr/bin/env node

/** ==============================================================
 * 🔁 Release back-merge
 * ---------------------------------------------------------------
 * After `gf:release:finish` (the release is merged into `main`
 * and tagged), brings `main` back into `develop` so develop
 * carries the version bump and the changelog. Opens a pull
 * request from `main` into `develop` (or reuses the open one),
 * waits for its checks, merges it with a merge commit, and
 * fast-forwards the local `develop`. Does nothing when `develop`
 * already contains `main`. Fails if a check fails or the wait
 * runs out (default 20 minutes).
 *
 * HOW TO RUN:
 *   npm run gf:release:backmerge
 *   npm run gf:release:backmerge -- --timeout-minutes 30
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `gf:release:backmerge`.
 *
 * @module git-flow-release-backmerge
 */

import { execFileSync, spawnSync } from "node:child_process";
import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logError,
  logGo,
  logInfo,
  logOk,
  logSkip,
  readPackageIdentity,
  repoRoot,
  sleep,
} from "../../../lib/tool-lib.mjs";
import { isPullRequestCiGreen, viewPullRequestByNumber } from "../utils/finish-merged.mjs";

const args = forwardedArgs();
const timeoutAt = args.indexOf("--timeout-minutes");
const timeoutMinutes = timeoutAt >= 0 ? Number(args[timeoutAt + 1] ?? "20") : 20;

/** Runs a command and returns trimmed stdout; throws on failure. */
const out = (bin, argv) =>
  execFileSync(bin, argv, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

/** Runs a command with inherited output and returns its exit code. */
const sh = (bin, argv) => spawnSync(bin, argv, { cwd: repoRoot, stdio: "inherit" }).status ?? 1;

const { version } = readPackageIdentity();
boxBanner(`▶️  gf:release:backmerge — main → develop (v${version})`);

if (sh("git", ["fetch", "--quiet", "origin", "main", "develop"]) !== 0) {
  logError("git fetch failed");
  process.exit(1);
}
const contained = spawnSync(
  "git",
  ["merge-base", "--is-ancestor", "origin/main", "origin/develop"],
  {
    cwd: repoRoot,
  },
).status;
if (contained === 0) {
  logSkip("develop already contains main");
  boxDone("gf:release:backmerge");
  process.exit(0);
}

let number = out("gh", [
  "pr",
  "list",
  "--head",
  "main",
  "--base",
  "develop",
  "--state",
  "open",
  "--json",
  "number",
  "--jq",
  ".[0].number // empty",
]);
if (number) {
  logSkip(`reusing open pull request #${number}`);
} else {
  logGo("gh pr create --base develop --head main");
  const url = out("gh", [
    "pr",
    "create",
    "--base",
    "develop",
    "--head",
    "main",
    "--title",
    `chore(release): merge main back into develop after v${version}`,
    "--body",
    `I bring \`main\` back into \`develop\` after the v${version} release, so develop carries the version bump and the changelog.`,
  ]);
  number = url.split("/").pop() ?? "";
  logOk(url);
}

const deadline = Date.now() + timeoutMinutes * 60_000;
const startedAt = Date.now();
for (;;) {
  const pr = viewPullRequestByNumber(number);
  const rollup = Array.isArray(pr?.statusCheckRollup) ? pr.statusCheckRollup : [];
  const failed = rollup.some((check) =>
    ["FAILURE", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED"].includes(
      String(check.conclusion || ""),
    ),
  );
  if (failed) {
    logError(`a check failed on #${number}: ${pr?.url ?? ""}`);
    process.exit(1);
  }
  // Checks register a few seconds after the pull request opens: wait at least a minute before trusting "none".
  if (pr && isPullRequestCiGreen(pr) && (rollup.length > 0 || Date.now() - startedAt > 60_000)) {
    break;
  }
  if (Date.now() > deadline) {
    logError(`checks on #${number} did not finish within ${timeoutMinutes} minutes`);
    process.exit(1);
  }
  logInfo(`waiting for checks on #${number}…`);
  await sleep(20_000);
}

logGo(`gh pr merge ${number} --merge`);
if (sh("gh", ["pr", "merge", number, "--merge"]) !== 0) {
  logError("gh pr merge failed");
  process.exit(1);
}
logOk(`merged #${number} into develop`);

if (out("git", ["rev-parse", "--abbrev-ref", "HEAD"]) === "develop") {
  sh("git", ["pull", "--ff-only", "origin", "develop"]);
} else {
  sh("git", ["fetch", "origin", "develop:develop"]);
}
boxDone("gf:release:backmerge");
