#!/usr/bin/env node

/** ==============================================================
 * 🏗️ Create GitHub repository
 * ---------------------------------------------------------------
 * Creates a private GitHub repository for this working tree,
 * adds it as `origin`, pushes `main` and `develop` (both must
 * exist locally, `main` first), keeps `main` as the default
 * branch, and optionally marks the repository as a GitHub
 * template. Re-running it on an existing repository skips the
 * create and only pushes and sets the flags. Requires `gh` with
 * the `repo` scope.
 *
 * HOW TO RUN:
 *   npm run gh:repo:create -- UdawgOrg/com-udawg-tpl-bot-telegram --template
 *   npm run gh:repo:create -- <owner>/<name> --description "One line"
 *
 * ---------------------------------------------------------------
 * Copyright 2026 Astitv Singh <https://github.com/astitvsingh>.
 * Author: Astitv Singh <https://github.com/astitvsingh>
 * SPDX-License-Identifier: Apache-2.0
 * ============================================================== */

/**
 * npm script `gh:repo:create`.
 *
 * @module gh-repo-create
 */

import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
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

const args = forwardedArgs();
const slug = args.find((arg) => /^[\w.-]+\/[\w.-]+$/.test(arg));
const template = args.includes("--template");
const descriptionAt = args.indexOf("--description");
const description =
  descriptionAt >= 0
    ? (args[descriptionAt + 1] ?? "")
    : (JSON.parse(readFileSync(path.join(repoRoot, "package.json"), "utf8")).description ?? "");

if (!slug) {
  logError("usage: npm run gh:repo:create -- <owner>/<name> [--template] [--description <text>]");
  process.exit(1);
}

/** Runs a command in the repo root with inherited output and returns its exit code. */
const sh = (bin, argv) => spawnSync(bin, argv, { cwd: repoRoot, stdio: "inherit" }).status ?? 1;

/** Runs a command quietly and reports whether it succeeded. */
const ok = (bin, argv) => spawnSync(bin, argv, { cwd: repoRoot, stdio: "ignore" }).status === 0;

boxBanner(`▶️  gh:repo:create — ${slug}`);

for (const branch of ["main", "develop"]) {
  if (!ok("git", ["rev-parse", "--verify", "--quiet", `refs/heads/${branch}`])) {
    logError(`local branch ${branch} is missing: commit on main, then run npm run gf:setup`);
    process.exit(1);
  }
}

if (ok("gh", ["repo", "view", slug])) {
  logSkip(`${slug} already exists`);
} else {
  logGo(`gh repo create ${slug} --private`);
  const create = ["repo", "create", slug, "--private"];
  if (description) create.push("--description", description);
  if (sh("gh", create) !== 0) {
    logError("gh repo create failed");
    process.exit(1);
  }
}

const url = execFileSync("gh", ["repo", "view", slug, "--json", "sshUrl", "--jq", ".sshUrl"], {
  cwd: repoRoot,
  encoding: "utf8",
}).trim();
if (ok("git", ["remote", "get-url", "origin"])) {
  sh("git", ["remote", "set-url", "origin", url]);
} else {
  sh("git", ["remote", "add", "origin", url]);
}
logOk(`origin → ${url}`);

for (const branch of ["main", "develop"]) {
  logGo(`git push -u origin ${branch}`);
  if (sh("git", ["push", "-u", "origin", branch]) !== 0) {
    logError(`push of ${branch} failed`);
    process.exit(1);
  }
}

const edit = ["repo", "edit", slug, "--default-branch", "main"];
if (template) edit.push("--template");
logGo(`gh ${edit.join(" ")}`);
if (sh("gh", edit) !== 0) {
  logError("gh repo edit failed");
  process.exit(1);
}
logOk(`${slug} is private${template ? " and a template" : ""}, default branch main`);
boxDone("gh:repo:create");
