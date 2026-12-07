# Changelog

## 0.1.0

### Minor Changes

- 177583b: I add the Telegram channel adapter template on top of `com-udawg-tpl-fastify`: grammY with auto-retry and the throttler, `/start` dialog state in Redis under `dialog:telegram:<id>` with a TTL, long polling locally and the `/telegram/webhook` route in production, the `node:26-alpine` image on port 4002, and the `docker:redis:start`, `docker:redis:stop` and `gh:repo:create` scripts.

### Patch Changes

- 7221df6: I fit the release flow to a private Docker service: `git:tag:verify` checks the tag against package.json, `gf:release:backmerge` brings `main` back into `develop` after a release, and Changesets now versions the private package without tagging it.
