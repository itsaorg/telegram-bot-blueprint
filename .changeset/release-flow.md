---
"com-udawg-tpl-bot-telegram": patch
---

I fit the release flow to a private Docker service: `git:tag:verify` checks the tag against package.json, `gf:release:backmerge` brings `main` back into `develop` after a release, and Changesets now versions the private package without tagging it.
