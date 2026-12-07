#!/usr/bin/env node

/** ==============================================================
 * ✏️ Rename GitHub repository
 * ---------------------------------------------------------------
 * Renames the `origin` repository on GitHub and points `origin`
 * at the new SSH URL. GitHub keeps redirecting the old name, but
 * every clone should switch. Re-running it after the rename only
 * fixes the remote. Requires `gh` with the `repo` scope and admin
 * rights on the repository.
 *
 * HOW TO RUN:
 *   npm run gh:repo:rename -- com-udawg-tpl-bot-telegram
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `gh:repo:rename`.
 *
 * @module gh-repo-rename
 */

import { execFileSync, spawnSync } from "node:child_process";
import {
  boxBanner,
  boxDone,
  forwardedArgs,
  logError,
  logGo,
  logOk,
  logSkip,
  repoRoot,
} from "../../../lib/tool-lib.mjs";

const newName = forwardedArgs().find((arg) => /^[\w.-]+$/.test(arg));
if (!newName) {
  logError("usage: npm run gh:repo:rename -- <new-name>");
  process.exit(1);
}

/** Runs a command quietly and returns its trimmed stdout, or "" on failure. */
const out = (bin, argv) => {
  try {
    return execFileSync(bin, argv, {
      cwd: repoRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
  } catch {
    return "";
  }
};

const remote = out("git", ["remote", "get-url", "origin"]);
const match = remote.match(/github\.com[:/]([\w.-]+)\/([\w.-]+?)(?:\.git)?$/);
if (!match) {
  logError(`origin is not a GitHub remote: ${remote || "(unset)"}`);
  process.exit(1);
}
const [, owner, current] = match;
const target = `${owner}/${newName}`;
boxBanner(`▶️  gh:repo:rename — ${owner}/${current} → ${target}`);

if (
  out("gh", ["repo", "view", target, "--json", "name", "--jq", ".name"]) === newName &&
  current !== newName
) {
  logSkip(`${target} already exists`);
} else if (current === newName) {
  logSkip(`origin already points at ${target}`);
} else {
  logGo(`gh repo rename ${newName} --repo ${owner}/${current} --yes`);
  const status = spawnSync(
    "gh",
    ["repo", "rename", newName, "--repo", `${owner}/${current}`, "--yes"],
    {
      cwd: repoRoot,
      stdio: "inherit",
    },
  ).status;
  if (status !== 0) {
    logError("gh repo rename failed");
    process.exit(1);
  }
}

const url = out("gh", ["repo", "view", target, "--json", "sshUrl", "--jq", ".sshUrl"]);
if (!url) {
  logError(`${target} is not visible to gh`);
  process.exit(1);
}
if (
  spawnSync("git", ["remote", "set-url", "origin", url], { cwd: repoRoot, stdio: "inherit" })
    .status !== 0
) {
  logError("git remote set-url failed");
  process.exit(1);
}
logOk(`origin → ${url}`);
boxDone("gh:repo:rename");
