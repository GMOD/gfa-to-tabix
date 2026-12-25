---
name: gaps-inside-a-contig
description: Dog, human, fly, Arabidopsis, rice and tomato still draw gaps in assemblies as deletions on the live site. The fix is released in every tool and the new files are partly hosted. What is left is to host the rest and switch the site.
metadata:
  repo: gfa-to-tabix, jb2hubs, jbrowse-components
---

# Hosting the files with gaps marked, 2026-12-25 09:40 UTC

**Read first:** [ADR 0024](../../docs/adr/0024-a-line-ends-at-a-run-of-n.md), the rule and the counts
per graph. This page has only what is left to do.

## State

- **Live:** gfa-to-tabix 6.8.0, graph plugin 14.5.1, and the haplotype lanes in JBrowse main
- **Not live:** no page and no config reads a new file yet

| graph | walks and bubbles, `.gapmarks.` names | coarse tier | variant table, `.sv.v5` |
|---|---|---|---|
| fly, Arabidopsis | hosted | building | built and checked, not hosted |
| tomato | walks hosted, bubbles unchanged | unchanged | has none |
| rice, dog | built, not hosted: wait for `verify7 exit 0` | building | built and checked, not hosted |
| human | building on lambda, bubbles unchanged | unchanged | built and checked, not hosted |

**Checked today, not to be done again**

- The five walk files hold the same text as those the page checks ran on, but for `leftout` in the header
- Variant tables: a haplotype loses a genotype only at a listed gap. The other differences are merged
  records that took another member's length (`host/svdiff2.py`, `host/hapat.py`)
- Tomato was built twice. `final.sh` gave its alignments by name, which numbers added segments
  otherwise; the hosted one has them in the panel's order, as its build script does
- The scripts left out human's coarse tier. 6.8.0 folds the hosted bytes (`b9e618f0…`)

## Where things run

`ngap-1225/` is `~/claude-scratch/ngap-1225/` on each server. `host/` in it is this session's.

| where | what | done when |
|---|---|---|
| ada | `final.sh`, walks and bubbles, into `/mnt/sdb/cdiesh/mc/<build>/walks-gapmarks-2026-12-25/` | `final680.out` ends in `done` |
| ada | then `tiers680.sh`, into `/mnt/sdb/cdiesh/tiers-680-20261225/` | `tiers680.checked`, and `tiers680.same` has no DIFFERS |
| lambda | `human680.sh`, into `hprc680/`, until about 11:00 UTC | `hprc680/sum` ends in `done` |
| lambda | dog's tier and the check that reads its whole graph | `dog/sum` has `source exit 0`, `dog/sum680` says the bytes match |

## Next, in order

1. **Host the rest from ada** with `host/upload.sh <local dir> <folder under demos/> <file> …`. It refuses
   a name that is taken and checks the hosted size
   - `<build>.gapmarks.fold10000.graph.bed.gz` and `.tbi` for fly, Arabidopsis, rice and dog: the build
     writes `<build>.fold10000…`, so rename a copy. Put a `<build>.gapmarks.fold10000.README.txt` beside
     each, in the form of the hosted `<build>.joined.fold10000.README.txt`
   - `hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz` and `.idx`, also to be kept on ada in
     `/mnt/sdb/cdiesh/hprcCatGenes/walks-gapmarks-2026-12-25/`, where `build-coarse-tiers.sh` reads it
   - Variant tables, `.vcf.gz`, `.tbi` and `.README.txt`: `cs2/*/out` for four and `cs/hprc/out` for human,
     to `jbrowse-data:jbrowse.org/pangenome/<config>/sv-callset/`, with the `rclone` flags in `upload.sh`
2. **Human's confirmed events:** `docs/walks-container/checks/events-marks/confirm.sh` on ada, with `EVENTS`
   the new events file from `hprc680/`. Host the result as
   `hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz.confirmed.events.gz` and `.idx`. The hosted one holds
   NA18879's false 3.6 Mb deletion, and this one must not
3. **READMEs:** jbrowse-components' branch `gapmarks-readmes` (worktree of that name) has five of them and
   two build scripts. Human's entry is left, under "Haplotype walks". Push it to main, then upload the
   READMEs over the hosted ones when the site switches, with the new files in each `*checksums.sha256`
4. **Switch the site** on jb2hubs' branch `gaps-mc` (worktree of that name, 4 commits, not pushed):
   `handoff/site_edit2.py <checkout> sizes.json`, whose head has the format. Then every test passes; 7 fail
   until it runs. Add rows to `hosted-files.tsv`. Eight tiers fold to the same bytes, so they keep their
   names and only their `builder` moves to 6.8.0, or `check-hosted-files` fails on two versions
5. **Text that goes stale:** `PANGENOME_PORTAL.md` lines 148, 167, 171 and 310, and the to-do
   `callsets-hold-assembly-gaps-as-deletions.md`. The dog page's is done: Zoey is off AMY2B's `misread`
6. **The claims gate's human file:** put it in ada's `~/work/walks8-gates/agents/claims-sweep/data/`, and
   name it in `claims-sweep.mjs` line 56 and `scheduled.sh` line 14
7. **Go live from ada:** `upload.sh` in `website/pangenome-config` moves the configs, and JBrowse views
   change with it. Then staging, its gates, and production. Another session's `run.sh --configs-only` was
   still running there at 09:34 UTC: let it finish, then rebase on what it pushes
8. **Tell the owner** on [the page](https://claude.ai/artifact/39BuMPzDgzwwiDCwjDZj2f), with the dog
   pairs in `handoff/pics/`. Then [the demos](../todo/demo-files-with-no-gaps-marked.md)

## Watch for

- **"Session open refused by peer" from ada** means the shared connection's ten sessions are taken. Wait.
  Never log in anew
- **Mouse, `from_gaf.rs` and three demo graphs are another session's,** "Skips walked elsewhere handoff"

## To tidy after

- Worktrees `gaps-inside` (here), `gaps-mc` (jb2hubs), `lanes-assembly-gap` and `gapmarks-readmes`
  (jbrowse-components, the first in the plugin too)
- On lambda: `ngap-1225` (150 GB of human graph), `lanes-gap-1225`, `review-gapline-1225`. On ada:
  `ngap-1225`, and `gaf-by-name/` in tomato's build folder
