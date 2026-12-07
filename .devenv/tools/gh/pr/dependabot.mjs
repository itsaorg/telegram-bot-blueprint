#!/usr/bin/env node

/** ==============================================================
 * 🤖 Dependabot pull requests
 * ---------------------------------------------------------------
 * `list` prints the open Dependabot pull requests with their
 * checks and merge state. `merge <n>` posts an optional review
 * comment, asks Dependabot to rebase (once) when the branch is
 * behind or conflicts, waits for green checks, then merges with a
 * merge commit and deletes the branch. It refuses a pull request
 * that Dependabot did not open and exits non-zero when a check
 * fails or the wait runs out (default 20 minutes).
 *
 * HOW TO RUN:
 *   npm run gh:pr:dependabot -- list
 *   npm run gh:pr:dependabot -- merge 11 --review-file .git/review.md
 *   npm run gh:pr:dependabot -- merge 11 --timeout-minutes 30
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `gh:pr:dependabot`.
 *
 * @module gh-pr-dependabot
 */

import { execFileSync } from "node:child_process";
import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logError,
  logGo,
  logInfo,
  logOk,
  logSkip,
  repoRoot,
  sleep,
} from "../../../lib/tool-lib.mjs";

const FIELDS =
  "number,title,author,state,headRefName,baseRefName,mergeStateStatus,statusCheckRollup,url";
const BAD = ["FAILURE", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE"];

/**
 * Runs gh and returns trimmed stdout; throws on failure.
 *
 * @param {string[]} argv - Arguments after gh.
 * @returns {string} Stdout.
 */
const gh = (argv) =>
  execFileSync("gh", argv, {
    cwd: repoRoot,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();

/**
 * Sums up a check rollup.
 *
 * @param {Array<{ status?: string, conclusion?: string, state?: string }>} rollup - Checks.
 * @returns {"failed" | "pending" | "green" | "none"} Summary.
 */
function checks(rollup) {
  if (!Array.isArray(rollup) || rollup.length === 0) return "none";
  const states = rollup.map((c) => String(c.conclusion || c.state || ""));
  if (states.some((s) => BAD.includes(s) || s === "ERROR")) return "failed";
  if (
    rollup.some((c) => c.status && c.status !== "COMPLETED") ||
    states.some((s) => s === "PENDING" || s === "")
  ) {
    return "pending";
  }
  return "green";
}

/** @param {{ login?: string }} author */
const isDependabot = (author) => /dependabot/i.test(String(author?.login ?? ""));

const [action, ...rest] = forwardedArgs();
boxBanner(`🤖 gh:pr:dependabot — ${action ?? "?"}`);

if (action === "list") {
  /** @type {any[]} */
  const pulls = JSON.parse(
    gh(["pr", "list", "--state", "open", "--limit", "50", "--json", FIELDS]),
  );
  const ours = pulls.filter((p) => isDependabot(p.author));
  if (ours.length === 0) logSkip("no open Dependabot pull requests");
  for (const p of ours) {
    logInfo(
      `#${p.number} [${checks(p.statusCheckRollup)} · ${p.mergeStateStatus}] ${p.title} → ${p.baseRefName}`,
    );
  }
  boxDone("gh:pr:dependabot list");
  process.exit(0);
}

if (action !== "merge" || !/^\d+$/.test(rest[0] ?? "")) {
  logError(
    "usage: npm run gh:pr:dependabot -- list | merge <n> [--review-file <path>] [--timeout-minutes <m>]",
  );
  process.exit(1);
}

const number = rest[0];
const reviewAt = rest.indexOf("--review-file");
const reviewFile = reviewAt >= 0 ? rest[reviewAt + 1] : undefined;
const timeoutAt = rest.indexOf("--timeout-minutes");
const timeoutMinutes = timeoutAt >= 0 ? Number(rest[timeoutAt + 1] ?? "20") : 20;

/** @returns {any} The pull request. */
const view = () => JSON.parse(gh(["pr", "view", number, "--json", FIELDS]));

let pr = view();
if (!isDependabot(pr.author)) {
  logError(`#${number} was opened by ${pr.author?.login ?? "?"}, not Dependabot`);
  process.exit(1);
}
if (pr.state !== "OPEN") {
  logSkip(`#${number} is ${pr.state}`);
  boxDone("gh:pr:dependabot merge");
  process.exit(0);
}
logInfo(`#${number} ${pr.title} (${pr.headRefName} → ${pr.baseRefName})`);

if (reviewFile) {
  logGo(`review comment on #${number} from ${reviewFile}`);
  gh(["pr", "review", number, "--comment", "--body-file", reviewFile]);
  logOk("review posted");
}

let askedRebase = false;
const startedAt = Date.now();
const deadline = startedAt + timeoutMinutes * 60_000;
for (;;) {
  pr = view();
  const state = checks(pr.statusCheckRollup);
  if (["BEHIND", "DIRTY"].includes(pr.mergeStateStatus) && !askedRebase) {
    logGo(`#${number} is ${pr.mergeStateStatus}: asking Dependabot to rebase`);
    gh(["pr", "comment", number, "--body", "@dependabot rebase"]);
    askedRebase = true;
    await sleep(60_000);
    continue;
  }
  if (state === "failed" && !["BEHIND", "DIRTY"].includes(pr.mergeStateStatus)) {
    logError(`a check failed on #${number}: ${pr.url}`);
    process.exit(1);
  }
  const settled = !["BEHIND", "DIRTY", "UNKNOWN"].includes(pr.mergeStateStatus);
  if (state === "green" && settled) break;
  if (state === "none" && settled && Date.now() - startedAt > 90_000) break;
  if (Date.now() > deadline) {
    logError(
      `#${number} not ready within ${timeoutMinutes} minutes (checks ${state}, ${pr.mergeStateStatus})`,
    );
    process.exit(1);
  }
  logInfo(`waiting on #${number} (checks ${state}, ${pr.mergeStateStatus})…`);
  await sleep(20_000);
}

logGo(`gh pr merge ${number} --merge --delete-branch`);
gh(["pr", "merge", number, "--merge", "--delete-branch"]);
logOk(`merged #${number} into ${pr.baseRefName}`);
boxDone("gh:pr:dependabot merge");
