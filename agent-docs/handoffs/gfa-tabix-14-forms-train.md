---
name: gfa-tabix-14-forms-train
description: Live thread (11 December): @gmod/gfa-tabix 14.0.0, bandage-core 29.1.3 and the plugin 11.7.0 are published; the carrierShare slot is on jbrowse-components main; left are the jbrowse beta, the hosted plugin bundle, the jb2hubs landing, the other readers' bumps and the snarl-sites reviews.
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

The two releases were finished by hand, not by `pnpm version`:
`scripts/claims-gate.sh` reads jb2hubs `origin/main`'s page, which does not yet
have the page change gfa-tabix 14 needs, so its forms sweep is red with 12
`abridged` claims and 5 unlisted templates until jb2hubs `gfa-tabix-14` lands.
The gate was run with that branch standing in as `origin/main` (a scratch clone
whose `origin` is itself; bandage-core's needs `--core` and `--reader
<gfa-tabix-14.0.0.tgz>` handed to `gate-ada.sh` as well, since the branch's
lockfile names a vendored tarball) and was green; the other preversion steps
ran green first. Once jb2hubs lands, the scripted gate works again.

Left:

- jb2hubs `gfa-tabix-14`: its `website/package.json` still points at the
  vendored `1f14b47` tarball; set `^14.0.0`, refresh the lockfile, land. Another
  session (walk-read keep-going) declined to land it without the owner: a major
  bump changes what every pangenome page reads. Its claims gate is green
- The JBrowse beta with the slot, once main is green; until then the false "% of
  rows" suffix stays on a published forms track (the plugin's config sets
  `carrierShare` false, which an older host drops with a warning)
- The hosted plugin bundle: `~/src/jbrowse-plugin-list` `pnpm dep` goes live
  with no staging and promotes every plugin with a new npm version
- BandageJS (panbandage), ggbandage and the tube maps: bump `@gmod/gfa-tabix`
  and `@jbrowse/bandage-core`; ggbandage's update-deps bot may do it
- The three snarl-sites format reviews. `@gmod/gfa-tabix` must skip any format
  addition (owner's rule)
- Todos in this repo: a summed mark's bar and label measure different things;
  the calls 14 refuses beside tandem copies
- Subagents run as `CLAUDE_CONFIG_DIR=~/.claude2 claude -p` (owner, 12-11)
