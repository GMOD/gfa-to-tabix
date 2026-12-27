---
name: release-tooling
description: Where the tools of the format 8 release live (the drawing gate, the known-failures pin, the reshoot harness, the packed tarballs, the backups, the writer's real-data check), the release gates, and what running them taught; paths as of 2026-11-19, not rechecked on ada since unless a line says so.
---

# Tools of the format 8 release

Taken from the release log on 2026-11-20. The log itself is in git history:
`git show 6e2b433:agent-docs/handoffs/2026-11-17-d655-next.md`. The gates,
pins, writer check and the hook and `pnpm dep` lines were added on
2026-11-25 from the 2026-10-30 to 11-14 session handoffs.

## Release gates

Set on 2026-11-05, after libraries went out before any consumer had
compiled against them and the ports found two graph-walks bugs within the
hour:

- No library release until every consumer is green against the exact
  versions to be released, all pinned alike
- A local run of the repo's whole CI job before any tag
- graph-walks' `pnpm release-check`, with `WALKS=<path or url>`, clean on
  the file to be hosted
- graph-walks' `preversion` holds its packed tarball to gfa-to-tabix's
  claims gate and then to the nightly VCF check
  (`scripts/claims-gate.sh`, `scripts/vcf-gate.sh`;
  `walks-against-vcf.md` says what to do when a release changes calls)
- The hosted swap in one pass, after the upload is audited from its URL

## The drawing gate

- `~/src/walks8-evidence/fab8f323/drawcheck-merged/ada-gates.sh <core commit> <baseline>`
  runs on ada under `~/work/walks8-gates/` and reads a clone of bandage-core
  by hash (`BANDAGE_CORE=`), with `PLUGIN=` and `PLUGIN_REPO=` for the sheet
- `SLOTS`, `SITES_SLOTS` and `LINKS_SLOTS` set how many drawings run at
  once; with `sites` first in `JOBS` a run takes about four hours
- A run outlives the session that started it: `--collect <commit> <stamp>`
  fetches a finished one, and results land under the full commit name in
  `runs/`
- Look at the contact sheet whole (`runs/<commit>/sheet/index.html`); a
  green gate is bookkeeping
- The raw `vg deconstruct` VCF sliced to the gate's 66 Minigraph-Cactus
  windows (`drawcheck-merged/windows.tsv`) is read as
  `$HOME/src/walks8-evidence/gate-inputs/drawcheck-slice.raw.vcf.gz`
  (`.tbi` beside it; `MC_VCF=` overrides). The laptop holds that copy,
  checked 2026-11-25; on 2026-11-14 the slice was also on ada at
  `/mnt/sdb/cdiesh/vcfcheck/drawcheck-slice.raw.vcf.gz`, not rechecked

## Comparing a run with the last accepted one

- `~/src/walks8-evidence/release-20261118/known_failures.py check <runs dir> <commit> pin-6ae5b1b.json`
  exits 1 on a regression against the pinned gate rows and planted rows
- A planted fault going from caught to no-op does not fail it, so diff the
  label rows and planted label rows by hand after a label change
- Byte-compare the new sheet with the last one; a shot that differs needs a
  reason

## Before a core change joins a candidate

- Pack it (`pnpm pack` from a frozen install) and run the plugin's suite
  installed from the tarball, not from a linked checkout: a0e4d0a passed
  core's suite and failed two plugin tests
- Tarballs are kept in `~/src/vendor/walks8-pack/`; the manifest of what was
  approved is `release-20261118/manifest.tsv`, and bundles of every branch
  of the candidate are in `release-20261118/backup/`

## Pinning unreleased packages by `file:`

- pnpm writes a `file:` path relative to the lockfile, so a lockfile
  written in a deeper worktree breaks `pnpm install` in the main checkout
- After a port lands from a worktree, run `pnpm install` in the main
  checkout before trusting its tests: its `node_modules` can still hold the
  old package
- A tarball packed while its package pins another by `file:` carries that
  pin: on 2026-11-07 bandage-core's listed graph-walks as a `file:`
  devDependency. Swap it before publishing

## The writer's real-data check

- `docs/walks-container/writer/scripts/release-check.sh` builds MC chr22
  and pggb chrY on ada from a git bundle of the commit to check, compares
  bytes with the previous build and runs the file checks; its header gives
  the bundle step and the call, and `release.done` says PASSED or FAILED
- `docs/walks-container/writer/scripts/genome-check.sh` runs the
  step-for-step rebuild of a genome-wide file against its GFA
- On 2026-11-07 ada had `~/work/release/launch.sh`, which clones
  `~/work/release/writer.bundle`'s main and starts the check detached, and
  `kill.sh` beside it to stop a run. Neither is in the repo; not rechecked

## Pictures

- BEFORE and AFTER shots in jbrowse.org's JBrowse with a local plugin build:
  `~/src/walks8-evidence/briefs-d655/reshoot-tools/` (`bundles.tsv` names
  each build, `jobs.mjs` the shots, `shoot.sh '<job regex>'` runs them,
  `compose2.py` writes the page)
- Draw ggbandage's gallery on the laptop: ada's R graphics stack seams
  gradient ramps

## The release chain in one command

Added 2026-12-02, measured that day on ada (24 cores).

- `ada:~/work/walks8-gates/tools/chain/chain.sh` (one script per repo
  beside it, `lib.sh`, `summary.mjs`): given a bandage-core commit or packed
  tarball and a branch per consumer, it packs core, runs the plugin,
  panbandage, ggbandage's bundle build and jb2hubs' checks against that
  tarball side by side, each to its own log, writes a `steps.jsonl` and
  prints one table of pass or fail with times and the changed-picture list.
  It publishes and pushes nothing. Read its header for the call
- The same steps took 59 min of wall-clock when an agent drove them one by
  one (`agents/release-6/`); the driver took 14 min on the released versions
- It runs three browser checks at once and re-runs a timed-out one once,
  shown as `-retry`: in 4 of 8 runs a browser wait timed out when many
  browsers read the hosted files together. The cause was not found
- ggbandage's R tests and gallery still run on the laptop

## The plugin's check tiers

Added 2026-12-02 (plugin main 7912005b).

- `pnpm check`: typechecks and the unit tests that import what changed
  against origin/main; for iterating
- `pnpm check:push`: format, typechecks, lint and the whole unit suite, about
  a minute at 12 workers
- `pnpm check:gates`: both gates and `shoot-figures --compare`; before a
  drawing change is released
- GitHub's Push workflow runs build, typechecks, lint, format, the unit
  suite, the host checks and e2e (about 9 min); `gates.yml` runs both gates
  and the figure compare on a `v*` tag or by hand
- The unit suite went from 309 s at any worker count to 48 s at 12 workers
  when `LinearGraphDisplay.test.ts` was split into eleven files; most of its
  tests wait 700 ms of real time for the linear view's update delay, so fake
  timers there would cut more. `scripts/pan-steady-gate.mjs` waits on
  conditions and takes `--jobs N`: 569 s became 60 s with loci side by side
- Measurements, plants and the split tool (`split-test.mjs`,
  `lgd-parts.json`): `~/src/walks8-evidence/sessions-20261202/speed/`

## Pushing

- **A push to panbandage's main deploys the demo.** Its pre-push hook is local
  (`.git/hooks/pre-push`, not in the repo) and runs `pnpm deploy` when the
  push updates `main`: it builds the checkout it is run from and syncs `dist/`
  to jbrowse.org/demos/bandagejs with `--delete`, then invalidates CloudFront.
  Other branches deploy nothing (read in the hook on 2026-12-27; on 2026-11-29
  it deployed on any push). Push main with `--no-verify` when the demo should
  stay as it is
- The plugin's pre-push hook (`.githooks/pre-push`) runs `format:check`,
  `typecheck`, `typecheck:tests` and `lint`. On 2026-11-05, typechecking
  through it against an overlaid core needed
  `pnpm_config_verify_deps_before_run=false`; not rerun. A `core-next`
  branch that needs an unreleased core cannot pass it against the published
  one, so on 2026-11-29 it was pushed with `--no-verify`, bandage-core's
  consumer job being its check
- bandage-core's `.github/workflows/push.yml` names the branch of the plugin,
  of panbandage and of this repo (for `known-variants.tsv`) that a core commit
  is tested with, `main` unless the commit says otherwise. Give the branch a
  name of its own, and delete it once it is on that repo's main: CI then tests
  main. Until 2026-12-27 the jobs took any `core-next` branch they found, so
  one session's branch turned every other core branch red
- jbrowse-plugin-list's `pnpm dep` updates the plugins, then commits,
  pushes, uploads and invalidates in one step
- The plugin's `pnpm version` pushes the branch it runs on
- A branch made with `git worktree add -b X origin/main` tracks main, and
  the global `push.default` follows the upstream, so `git push origin X`
  lands on main. It did so in the plugin on 2026-12-16 (reverted in
  b1ae74f2) and twice before. Make branches with `--no-track` and push with
  both sides named: `git push origin X:refs/heads/X`
- jb2hubs' website build needs `NODE_OPTIONS=--max-old-space-size=8192`, and
  its `deploy.sh` needs the `myserver` ssh alias, which ada has

## ada

- One shared ssh master, few connections; if it drops, a new login needs the
  owner (`ssh -fN -o ControlPersist=yes ada`)
- Wait for a job with `ssh ada "tail --pid=<pid> -f /dev/null"`, not a
  sleep loop
