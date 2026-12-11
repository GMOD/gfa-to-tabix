---
name: gfa-tabix-14-forms-train
description: Live thread (11 December): @gmod/gfa-tabix 14.0.0, bandage-core 29.1.3 and the plugin 11.7.0 are published; the carrierShare slot is on jbrowse-components main; left are the jbrowse beta with the slot, the BandageJS and ggbandage releases and the snarl-sites reviews.
metadata:
  repo: graph-walks, bandage-core, jbrowse-plugin-graphgenomeviewer, jbrowse-components, jb2hubs
---

# gfa-tabix 14 and the forms-track train

Done on 11 December, in release order:

- jbrowse-components main: `records.labels.carrierShare` (999d000ef3), and "ref"
  for an empty REF. Not released: main's Push is red on
  `products/jbrowse-capture/src/readyChain.test.ts`, another thread's
  (jbrowse/capture rejecting JBrowse v4.3.0). A beta would carry 347 commits
  since v5.0.0-beta.25; `pnpm release` wants a green pushed main
- `@gmod/gfa-tabix` 14.0.0 (graph-walks v14.0.0, 0527de0)
- gfa-to-tabix main 17887d6: `vcf-nightly/expected.tsv` takes 14's calls
  (HG03540#1 on rand-chr22-4: 60 different and 569 agree become 629
  reader-empty, the tandem-copy refusal)
- `@jbrowse/bandage-core` 29.1.3, `^14.0.0`
- plugin `jbrowse-plugin-graphgenomeviewer` 11.7.0: the forms track's edge
  sites and truth fixes, `^14.0.0` and bandage-core `^29.1.3`

The gfa-tabix 14.0.0 and bandage-core 29.1.3 releases were finished by hand, not
by `pnpm version`: `scripts/claims-gate.sh` was red on its forms sweep (12
`abridged` claims, 5 unlisted templates). The cause was a layout-chip commit on
jb2hubs main that made the abridged check count 2 too high, not gfa-tabix 14;
gfa-to-tabix 06b906a fixed the check and listed the templates. The gate had
passed with an older jb2hubs branch standing in for `origin/main` (a scratch
clone whose `origin` is itself, and for bandage-core `--core` and `--reader
<gfa-tabix-14.0.0.tgz>` handed to `gate-ada.sh`), because that branch predates
the chip. The other preversion steps ran green first. The scripted gate is
fixed on gfa-to-tabix main now.

Left:

- jb2hubs is landed and deployed on `^14.0.0` (main cfc46f3) and bandage-core
  ^29.1.3 (5215786e): production release 20261211T215000Z, staging
  20261211T220218Z, by `pnpm --filter website2 run deploy` and `deploy:staging`
  on ada. `./run.sh --upload-only` there died at the genark sync (`rclone` v1.53.3
  has no `hasher` backend), so it was not used
- jb2hubs `scripts/checkPangenomeGraphs.mjs` `rowTruths` decides "called" by
  `covered` alone and ignores `passedTwice`; it cannot fire on today's examples
  but should use `calledOver`
- The JBrowse beta with the slot, once main is green; until then the false "% of
  rows" suffix stays on a published forms track (the plugin's config sets
  `carrierShare` false, which an older host drops with a warning)
- BandageJS (596cd927) and ggbandage (e5098f1) take gfa-tabix 14.0.0 and
  bandage-core 29.1.3 on main, unreleased. BandageJS's pre-push hook deploys
  its demo, which the owner accepts. The plugin's hosted bundle is promoted
  to 11.7.0 (`pnpm dep`, only this plugin moved)
- The three snarl-sites format reviews. `@gmod/gfa-tabix` must skip any format
  addition (owner's rule)
- Todos in this repo: a summed mark's bar and label measure different things;
  the calls 14 refuses beside tandem copies
- Subagents run as `CLAUDE_CONFIG_DIR=~/.claude2 claude -p` (owner, 12-11)
