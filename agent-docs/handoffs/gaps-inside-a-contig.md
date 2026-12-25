---
name: gaps-inside-a-contig
description: Dog, human, fly, Arabidopsis, rice and tomato still draw gaps in assemblies as deletions on the live site. The fix is released in every tool, the final files are building unattended, and what is left is to host them and switch the site.
metadata:
  repo: gfa-to-tabix, jb2hubs, jbrowse-components
---

# Hosting the files with gaps marked, 2026-12-25

**Read first:** [ADR 0024](../../docs/adr/0024-a-line-ends-at-a-run-of-n.md), the rule and the counts
per graph. This page has only what is left to do.

## State

- **Done and live:** gfa-to-tabix 6.8.0 is on main (753afe4). Its release was still in tests when
  this was written: `gh release view v6.8.0`. Graph plugin 14.5.0 is hosted, and
  jbrowse-components main has the lanes (4db71727b4)
- **Not live:** no hosted file has changed but mouse's, on 12-24. The site also locks gfa-tabix
  14.4.2, so its own haplotype map ignores the marks, mouse's too
- **The site's half** is on jb2hubs' local branch `gaps-mc`, worktree `.claude/worktrees/gaps-mc`, 3
  commits, not pushed. Rows give a haplotype "no call" at a gap and keep it, and the variant tables
  are `v5`. 7 of its 334 tests fail until step 3, by design

## Building unattended

Both wait for the 6.8.0 binary, then write to new folders. Nothing uploads.

| where | what | done when |
|---|---|---|
| ada `~/claude-scratch/ngap-1225/` | `final.sh`: walks and bubbles of fly, Arabidopsis, rice, dog, and tomato's walks, into `<build>/walks-gapmarks-2026-12-25/` under `/mnt/sdb/cdiesh/mc/` and `tomatoPangenome/` | `final680.out` ends in `done`, every exit 0 |
| the same | `tiers680.sh`: tiers but dog's and human's, into `/mnt/sdb/cdiesh/tiers-680-20261225/` | `tiers680.checked`, and `tiers680.same` has no DIFFERS |
| lambda `~/claude-scratch/ngap-1225/` | `human680.sh`, about 90 minutes, into `hprc680/` | `hprc680/sum` ends in `done` |
| the same | dog's tier, and the check that reads its whole graph (70 GB, too much for ada) | `dog/sum` has `source exit 0`, `dog/sum680` says the bytes match |

## Next, in order

Scripts are in `ngap-1225/handoff/` on both servers.

1. **Human's confirmed events:** copy `hprc680/` to ada, then run `events-marks/confirm.sh` with `EVENTS`
   its new events file. The hosted ones hold NA18879's false 3.6 Mb deletion
2. **Upload from ada** with `rclone copyto <file> jbrowse-data:jbrowse.org/demos/…`, new names only:
   `<build>.gapmarks.<REF>.walks.gz`, `.gapmarks.bubbles.bed.gz`, `.gapmarks.fold10000.graph.bed.gz`, with
   their `.idx` and `.tbi`, and `hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz` with its
   `.confirmed.events.gz`. Variant tables go to `pangenome/<config>/sv-callset/`: `cs2/*/out` for
   four, `cs/hprc/out` for human. `cs/` has older ones of the four, with 16 genotypes at gaps left
3. **Switch the site:** `site_edit2.py <gaps-mc> sizes.json`, whose head has the format. Then every test
   passes. Add rows to `hosted-files.tsv`. Eight tiers fold to the same bytes, so they keep their
   names and only their `builder` moves to 6.8.0, or `check-hosted-files` fails on two versions
4. **Text that goes stale:** `pangenomeDogLoci.ts` on Zoey's gap at AMY2B, `PANGENOME_PORTAL.md` lines
   148, 167, 171 and 310, and the to-do `callsets-hold-assembly-gaps-as-deletions.md`
5. **The claims gate's human file:** put it in ada's `~/work/walks8-gates/agents/claims-sweep/data/`, and
   name it in `claims-sweep.mjs` line 56 and `scheduled.sh` line 14
6. **Go live from ada:** `upload.sh` moves the configs, and JBrowse views change with it. Then staging,
   its gates, and production
7. **Tell the owner** on [the page](https://claude.ai/artifact/39BuMPzDgzwwiDCwjDZj2f), with the dog
   pairs in `handoff/pics/`. Then [the demos](../todo/demo-files-with-no-gaps-marked.md)

## Already checked, on files the release should reproduce

- The claims gate passes on all five pages with the new files. 31 of 33 example windows read the
  same; the Arabidopsis knob and dog AMY2B change, both at gaps
- Human's file is the hosted one everywhere but at gaps, once line starts and piece numbers, which
  move along a contig past one, are set aside (`tilecmp.cpp`)
- Making every gap longer changes nothing in fly or Arabidopsis

## Watch for

- **"Session open refused by peer" from ada** means the shared connection's ten sessions are taken. Wait.
  Never log in anew
- **Mouse, `from_gaf.rs` and three demo graphs are another session's,** "Skips walked elsewhere handoff".
  It will say whether its fix changes tomato
- **Another session is releasing plugin 14.5.1.** Hold pushes to the plugin until it is out

## To tidy after

- Worktrees `gaps-inside` (here), `gaps-mc` (jb2hubs) and `lanes-assembly-gap` (jbrowse-components and
  the plugin)
- On lambda: `ngap-1225` (150 GB of human graph), `lanes-gap-1225`, `review-gapline-1225`. On ada:
  `ngap-1225`
