# Changelog

## 0.1.1

### Patch Changes

- 32b2ac3: I add `npm run gh:pr:dependabot`, which lists open Dependabot pull requests and merges one with a merge commit after a review, a rebase request when it is behind, and green checks.
- 8f245d6: I add `npm run gh:release:status`, which reports the `release.yml` run, the GitHub Release and the GHCR image tag for a version, and can wait for the run with `--watch`.

## 0.1.0

### Minor Changes

- 177583b: I add the Telegram channel adapter template on top of `com-udawg-tpl-fastify`: grammY with auto-retry and the throttler, `/start` dialog state in Redis under `dialog:telegram:<id>` with a TTL, long polling locally and the `/telegram/webhook` route in production, the `node:26-alpine` image on port 4002, and the `docker:redis:start`, `docker:redis:stop` and `gh:repo:create` scripts.

### Patch Changes

- 7221df6: I fit the release flow to a private Docker service: `git:tag:verify` checks the tag against package.json, `gf:release:backmerge` brings `main` back into `develop` after a release, and Changesets now versions the private package without tagging it.
