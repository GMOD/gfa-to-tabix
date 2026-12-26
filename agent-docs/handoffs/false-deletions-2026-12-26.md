---
name: false-deletions-2026-12-26
description: State of the false-deletion work and the one-recipe rebuild of the pangenome pages, written when ada ran out of memory. What is live, what waits, what exists only on ada or lambda, and the commands to go on. Read before touching the tiers, cattle's walk file or the mouse and tomato graphs.
---

# False deletions and one recipe: state on 2026-12-26, 00:20 EST

The aim, in the owner's words: every page's pangenome built "identically so we
have consistent pangenomes across all our examples", and no wrong picture,
above all no false deletion that is our fault. Losing a true deletion counts as
much as showing a false one.

**Live and done**

- bandage-core 40.3.0 and graph plugin 14.8.0, on jbrowse.org since 00:08 EST.
  C4 says 46 haplotypes and not 155, HBG1/HBG2 4 and not 347. Gaps in the
  reference, inversion lengths, link heads and gene names on loops are in it
- `scripts/check-deletions/known-variants.tsv` and the claims gate on main
  (969117c) fit that release. jb2hubs' `known-variants.yml` passed on the live
  graphs and pages at 00:14
- Nothing live depends on ada

**Not done:** the zoomed-out graphs (tiers), cattle, mouse and tomato. Their
pages still draw the old false deletions.

## ada

Down since 2026-12-25 22:20 EST. The owner says it is out of memory. Of ours it
ran tomato's chr8 cactus pilot, in `vg validate`, meant to be capped at 50 GB,
though nobody checked that the cap took. Perhaps three minimap2 jobs of a mouse
test ran too, with no cap.

With a console, this ends ours, and nothing of it is worth keeping alive:

```
pkill -f tomato_after.sh; pkill -f tomato-microtom-chr8-pilot; pkill -f judgeChanges.py
```

After a reboot, `journalctl -k -b -1 | grep -iE 'oom|killed process'` says what
filled the memory. Rules from here on:

- Start nothing on ada until the session "Gfa-to-tabix 6.8.0 contig gaps" says
  that its jb2hubs deploy is through. The crash cut it off
- Every job there runs in `systemd-run --user --scope -p MemoryMax=.. -p
  MemorySwapMax=0`, and check that the scope exists
- Only a person logs in, with a 6-digit code: `ssh -fN ada-login`, then
  `ssh -fN lambda-login`. lambda refuses the laptop's address, so it needs ada

**If ada stays down:** the tiers and cattle need only lambda, which has its own
copies of the graphs and assemblies they read. Somebody has to let the laptop's
address in on lambda, or log in to it from elsewhere. Only on ada are the
tomato pilot, the mouse chr1 pilot (`/mnt/sdb/cdiesh/mc/mouse-mm39-chr1-pilot`)
and the mouse FASTAs by chromosome. None is needed for a decision already made:
pilots can be run again, and the FASTAs come from their accessions.

## 1. The eight tiers (release 6.8.4). Needs lambda

Branch `straight-turns`, frozen at b769969, pushed, CI green. The rule is in
ADR 0025 on it. In trial folds human, mouse, cattle, tomato and Arabidopsis
lose no carried deletion. Fly loses one, chr2L:21,437,042-21,535,543, which is
`fold-loses-changes-that-end-in-a-kept-allele.md`.

Everything is in `lambda:~/claude-scratch/one-recipe-c/`. `host-684/` there is
made by a rule that loses true deletions: never host it.

1. Read `v2/t11.rice.out`, `v2/t11.dog.out`, `v2/t2/src1.out`, `v2/t2/src2.out`:
   the rice and dog trials and the source checks, left running. A carried
   deletion lost in rice or dog comes before anything else
2. Put the tree of b769969 in `host-684b/src` and its binary at `host-684b/gtt`.
   Then `tiers/host2.sh <name>...` folds, dog last and alone (60 GB, 36 min),
   and `tiers/judge.sh <name>...` checks each against its live tier and its graph
3. The source check in its final form has passed on cattle only. All eight have
   to
4. `scripts/check-deletions.sh` for the pages with `tier` rows. On human's trial
   tier it still lists 160 ways over a gap (343 live) and 49 half inversions (59
   live) when run without `--known`. Look at some on the page before hosting
5. The branch's docs: ADR 0024 and 0025 state the final rule with some numbers
   from before it, ADR 0025 lacks the leftover loops per species and its cost
   table (`tiers/gone.py` lists what one tier has and another lacks), and
   `deletions-lost-beside-reference-gaps.md` is out of date: five of human's 15
   are back in the trial tier. Main has moved on, so rebase first
6. Then: merge, release 6.8.4, upload under new names, `hosted-files.tsv`, the
   configs of all eight and the demo tiers, "It adds 5 large inversions" to 4 in
   mouse-mm39.json (two places), jb2hubs branches `drop-6.8.3-exceptions`,
   `fly-in2lt-switch`, `human-walks-682`, jbrowse-components branch
   `one-release-builds`, and the words "the tiers of 6.8.4" out of
   known-variants.tsv

Rows to land with them: `tiers/kv.human.tsv`, without chr18:20.70-20.92 Mb,
whose sequence HG01978 has 100 kb before. Fly and dog rows are still to find.
Dog chr23:20.93 and chr35:0.88 Mb have no carrier: not those. The owner has seen
the pictures (artifact "Zoomed-out graphs, before and after", marked on hold)
and is told before the switch.

## 2. Cattle's walk file. Needs lambda

jb2hubs branch `bovine-gaps` (3aca711af7c9), pushed, **not to be merged**: its
config and rows name a file that is wrong. What counts on it is
`website/pangenome-config/judgeChanges.py`, the test for all species, with its
plants. It tells of each change of 10 kb or more whether the genome's own
assembly bears it out.

1. `lambda:~/claude-scratch/one-recipe/a/cattle/v6/judged.tsv` should be there.
   If it isn't, the last four lines of `cattle/next.sh` make it, in about an hour
   with 11 jobs. `v5/judged.tsv` is from the test before its blind spot was closed
2. Copy `cattle/` to `one-recipe/a/cattle/final/` and run `finish.sh`: the cut,
   the build by 6.8.3, verify7, and 20 + 20 places read from the FASTAs
3. The gate on it. Gaur's chr27:6,345,695-7,202,077 must be gone. Then host it as
   `bovine-arsucd12-minigraph.checked.bosTau9.walks.gz`; `rows.py` fills the rows
4. For the owner: every loss of 10 kb or more that goes, and which test refused
   it. For the table: Angus' losses in chr27:6.24-7.20 Mb, once refused
5. Left out: about 175 false losses of 1 to 10 kb, by a sample of chr25-29.
   `cattle-chr27-gap` and `site-cattle-chr27-gap` in known-places.tsv blame Angus
   for a span that is Gaur's

After it, branch `gapped-lengths` (73f5c49, green) can land.

## 3. Mouse and tomato

Recommended to the owner, who has not answered: keep mouse's minigraph graph and
take out the deletions its assemblies refute, with judgeChanges.py, as for
cattle. On chr1 the deletions that one graph alone has are true two times in
three, whichever graph it is (`mouse-tomato/notes.txt`). Every right/wrong count
from before 22:10 EST on 25 December came from a broken test.

- To finish the mouse table: `common_run2.py five` first. C3H_HeJ chr1:63,013,946
  has to come out false, and PWK_PhJ 108,957,146 with about 6.9 kb really gone.
  Then `all`. It needs the mouse FASTAs
- Tomato's pilot: run it again only if the owner wants the comparison. Cattle's
  was never started and isn't needed

## 4. Needs no server

**Whether calling moves out of the viewer is the owner's to rule.** They said it
belongs in an outside program. The session "Deletion and inversion film" has a
spike (`spikes/jumpcall`, branch `spike-calls`), under review and not to be built
on. It has 17 of 19 human places exact, where core 40.3.0 has 12, but part of the
table came from the graph too. It leans to an ordinary VCF or BED track beside
the graph, and to published calls before our own: HPRC release 2 has PAV, dipcall
and SVIM-asm calls for each person, made from the assemblies. Until there is a
ruling:

- add no calling rule to bandage-core, and leave `skippedReference.ts` as it is
- hold what is marked *waits for the calls* below
- don't cut refuted places out of cattle's walks (section 2, `finish.sh`): that
  session and I would keep them as published, with the skip drawn and called a
  skip. The verdicts in `judged.tsv` are worth having either way, since jumpcall
  can't read minigraph's graphs

In the order I'd do them:

1. **Blank views. Done, and held back.** Human chr17:45.4-46.7 Mb and
   chr14:19.0-20.2 Mb draw nothing but a notice to zoom in, as the walk file's cut
   is refused for its size. The plugin's branch `blank-view` (pushed, 292 tests of
   the track pass) draws the tier there. Release it with the tiers of section 1 and
   not before: at chr14:19.6 Mb the live tier has a known false deletion, which the
   blank view hides today
2. **Frequencies**, asked for by the owner. *Waits for the calls.* The count goes on an arc's own label
   ("32.7 kb, 46 hap."), since screenshots don't show a hover, and lines get
   thickness by haplotypes in the zoomed-out view. More labels were turned down.
   The counts come from an events file for each page (`gfa-to-tabix events`, 0.4
   to 4 MB, from the hosted walk files); only human has one hosted.
   `frequency/match.py` matches 73 to 98% of a tier's marks. A count is too low
   where ends differ by over 1 kb. Pictures before it goes live. Tell "C4 tube map
   key placement" before touching the thickness rows of graphKey.ts
3. **The word "deletion" in the tube map.** *Waits for the calls.* It reads only
   the view, so a deletion over a third of it says "skips"
4. **Dog chr15:17.12 Mb:** the inversion's arrow covers 25.5 kb, of which 15.8 kb
   are reversed (`pictures/dog15.mjs`). The label is right, the arrow is not
5. **"Skips" in every wide view: mended, not live.** With plugin 14.8.0 a view of
   about 350 kb or more calls no skip a deletion: UGT2B17 reads "skips 117 kb" at
   600 kb and "deletion 117 kb" at 195 kb. The plugin took the reference's gaps as
   unknown past 1 Mb of read. It now reads them off the .2bit's own list, 70 kB
   (`twoBitRunsOfN.ts`, on the plugin's main). Release it once the site's deploy of
   2026-12-26 is through, and look at that place on the live page at both widths:
   check-deletions.sh hands the gaps to the core itself, so it can't see this.
   HLA-DRB is not slower with 14.8.0, by one round of timings
6. bandage-core 40.3.0 in panbandage, ggbandage and jb2hubs. jb2hubs only after
   the deploy. The session that had this is closed
7. An ADR for what "deletion" means: reference that a haplotype lacks at this
   place. Anything else, or not known, is "skips"
8. **Copies told apart by their sequence.** *This is what the caller does.* 10 rows
   of the table wait for it.
   Worst are human chr13:66.14 Mb (255 for 23) and chrX:55.08 Mb (44 for 2). Size
   alone can't decide it further off than one length of the skip. Then the
   reference turned round at chr11:50.15 Mb

## Where things are

- Scripts named above: `false-deletions-scripts/`, beside this file. They hold
  paths of ada and lambda as they were
- Owner's pages: "Close-ups, before and after" (live), "False deletions: what is
  live" (has the list of what is still wrong), "Zoomed-out graphs, before and
  after" (on hold)
- The claims gate runs on the laptop in 35 minutes once the walk files are
  copied: `claims-gate/get.sh`, `claims-gate/run3.sh`
- Finished worktrees: bandage-core `inversion-length`, `known-variants`,
  `broken-skips-2`; the plugin's `reference-n`, `next-4021`; gfa-to-tabix
  `gate-skip-words`. Their commits are on main. Compare before removing:
  bandage-core `has-it-elsewhere`, `reference-n`, `read-edge` (on main, but
  changed on the way) and gfa-to-tabix `tier-gap-spans` (squashed into
  `straight-turns`)
