# Changelog

## 0.3.0

### Minor Changes

- cc45369: I made `npm run npm:publish:local` always reserve the package name with `0.0.0` (or a `0.0.0-<tag>` from `--version`), whatever `package.json` says, and restore `package.json` afterwards, so the real version stays for the release workflow with provenance. `npm run npm:deprecate:reservation` now takes several versions and defaults to `0.0.0` and `0.0.0-stage`.

### Patch Changes

- 6a604f2: The init CLI is refreshed from ts-blueprint. It now supports template questions (`--<option> <choice>`) and lists them in `--help`; this blueprint declares none, so `init` asks the same questions as before.

## 0.2.0

### Minor Changes

- b895b94: I turned the template into the generic `@itsaorg/telegram-bot-blueprint`. It has itsaorg names and links, no UpDawg workspace rules in `.claude/`, and no project board settings. Local containers are `blueprint-redis` and `blueprint-smoke`. It uses the uniform ts-blueprint issue forms, PR template and labels, with branch slugs of at most 50 characters. Images go to the lowercased `ghcr.io/<owner>/<repo>`. It now ships the ts-blueprint init CLI in `cli/`, so `npx @itsaorg/telegram-bot-blueprint my-bot` scaffolds a private bot, and the release workflow publishes the template to npm.

## 0.1.1

### Patch Changes

- 32b2ac3: I add `npm run gh:pr:dependabot`, which lists open Dependabot pull requests and merges one with a merge commit after a review, a rebase request when it is behind, and green checks.
- 8f245d6: I add `npm run gh:release:status`, which reports the `release.yml` run, the GitHub Release and the GHCR image tag for a version, and can wait for the run with `--watch`.

## 0.1.0

### Minor Changes

- 177583b: I add the Telegram channel adapter template on top of `com-udawg-tpl-fastify`: grammY with auto-retry and the throttler, `/start` dialog state in Redis under `dialog:telegram:<id>` with a TTL, long polling locally and the `/telegram/webhook` route in production, the `node:26-alpine` image on port 4002, and the `docker:redis:start`, `docker:redis:stop` and `gh:repo:create` scripts.

### Patch Changes

- 7221df6: I fit the release flow to a private Docker service: `git:tag:verify` checks the tag against package.json, `gf:release:backmerge` brings `main` back into `develop` after a release, and Changesets now versions the private package without tagging it.
