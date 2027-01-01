---
name: false-deletions-2026-12-26
description: State of the false-deletion work and the one-recipe rebuild of the pangenome pages, written when ada ran out of memory and brought up to date on 27 December, when human's list of moved copies went live. What is live, what waits, what exists only on ada or lambda, and the commands to go on. Read before touching the tiers, cattle's walk file or the mouse and tomato graphs.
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

**Live since 2026-12-27, 07:03 EST: human's moved copies.** The graph has
haplotypes skip DNA that they have near by, 67,188 times at 3,110 stretches. A
hosted list names them, and page and graph call none of it lost.

- What the list is and who is on it: [docs/moved-copies.md](../../docs/moved-copies.md)
- **The owner's rule since then: "if we cant confidently say deletion we shouldnt and
  just say skip", for every species, human too.** What is read off the walks says
  "skips", "adds" and "unknown". "Deletion" is left to an outside call
  (`ideas/ready/label-bubbles-with-an-outside-vcf.md`). Live since 27 December:
  the plugin at 15:30 EST, the site at 16:57 EST. jb2hubs' ADR 0009 has the
  decision. So the few thousand false losses that the first list leaves need no
  second one
- What is left on the pages: jb2hubs' `agent-docs/todo/gap-rules-left-on-the-pages.md`
- **On jb2hubs main, waiting for the next site deploy:** mouse, tomato and cattle rows
  say what every assembly has, no first row with nobody in it, no gene lane for a
  haplotype that is unknown up to the window's edge
- **Still false:** the human variant table calls GSTM1 lost in 390 haplotypes, and 306
  lack it. A corrected table was stopped, since it needed rules of its own. jb2hubs'
  branch `tables-list` is not for merging
- **Proposed next, waiting for the owner:** a row is the haplotypes with the same genes in the
  same order, from their own annotation, with no cut-off for "the same change". The proposal, its numbers
  and all loose ends are on the laptop in `~/todos/pangenome-rows.md`
- Released: gfa-tabix 14.7.0, bandage-core 42.0.0, plugin 16.0.0, and the site on
  that core
- **Still false in JBrowse, not new:** three inversion labels at amylase, one
  haplotype each, state the skip beside the turned stretch as turned too
  (`todo/claims-sweep.md`). graph-fold sizes them
- How the site goes out from the laptop, step by step:
  `~/claude-scratch/false-deletions-2026-12-26/turned-copies/BRIEF-DEPLOY-2.md`,
  `NOTES-DEPLOY-2.md` and `deploy2/` there. The lead's log of both days is
  `NOTES.md` one folder up

**Not done:** the zoomed-out graphs (tiers), cattle, mouse and tomato. Their
pages still draw the old false deletions.

## ada

**Back since 2026-12-28.** The unfinished tomato pilot was deleted on 2026-12-31; its inputs are kept in
`/mnt/sdb/cdiesh/mc/tomato-microtom-chr8-inputs`. The mouse chr1 pilot is finished and still there.

**lambda ignores `MemoryMax`** (cgroup v1, seen 2026-12-31), though systemd shows it as set. Run
`false-deletions-scripts/guard.sh UNIT.service TOTAL_GB FREE_GB` beside a job there. On ada the cap works.

What follows is from 26 December. Down since 2026-12-25 22:20 EST. The owner says it is out of memory. Of ours it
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

**Don't merge it (2026-12-29):** a review found true deletions and inversions that it loses,
[straight-turns-loses-true-changes](../todo/straight-turns-loses-true-changes.md). Mend those before the steps below.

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

## 2. Cattle's walk file. Built, and not to be hosted

**Built on 2026-12-31 by the steps below, and it loses true changes.** It is in
`lambda:~/claude-scratch/one-recipe/a/cattle/v6/new/`. Of 5,835 changes of 10 kb or more it drops 1,650. `look.py`
read a random 120 of those from the assemblies (`v6/s120.out`):

- 45 differ from what the walk says, so dropping them is right
- 47 could not be placed, which proves nothing either way
- 28 fit the assembly in size. In 10 of them at least 30% of the 31-mers on both sides are found too, so about
  8% (5 to 15%) of all that it drops is most likely true. Four of the 10 are stretches turned round, such as
  BSW and YAK chr16:48,433,320-48,449,579: no loss, but a true change, and the cut takes it away

Of 20 that it keeps, 18 fit, one doesn't (BSW chr3:21,294,442) and one could not be placed. Gaur's
chr27:6,345,695-7,202,077 is gone, as wanted.

So leave the live file. The pages say "skips", which doesn't claim a loss. The verdict "false" of judgeChanges.py
means "not lost", and that is no reason to end a walk. The steps that led here:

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

Branch `gapped-lengths` didn't depend on this and is on main. What it leaves is in
[bubble-files-that-state-gapped-lengths](../todo/bubble-files-that-state-gapped-lengths.md).

## 3. Mouse and tomato

**Dropped on 2026-12-31, mouse's graph and walk file stay as they are.** The plan below takes changes out by
judgeChanges.py, which took true ones out of cattle's file (section 2). The owner left the call to the session.
Tomato's pilot is deleted and nobody needs it.

What was recommended on 26 December: keep mouse's minigraph graph and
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

**Who decides what is a loss.** On 2026-12-26 a file of outside calls (PAV) and
loops painted with the reference they match were both tried and dropped:
`false-deletions-site-tables-lanes-2026-12-26.md` says why. The list of moved
copies took their place for human. Don't cut refuted places out of cattle's walks
(section 2, `finish.sh`); a list for cattle can say the same.

In the order I'd do them:

1. **Blank views. Done, and held back.** Human chr17:45.4-46.7 Mb and
   chr14:19.0-20.2 Mb draw nothing but a notice to zoom in, as the walk file's cut
   is refused for its size. The plugin's branch `blank-view` (pushed, 292 tests of
   the track pass) draws the tier there. Release it with the tiers of section 1 and
   not before: at chr14:19.6 Mb the live tier has a known false deletion, which the
   blank view hides today
2. **Frequencies**, asked for by the owner. The count goes on an arc's own label
   ("32.7 kb, 46 hap."), since screenshots don't show a hover, and lines get
   thickness by haplotypes in the zoomed-out view. More labels were turned down.
   The counts come from an events file for each page (`gfa-to-tabix events`, 0.4
   to 4 MB, from the hosted walk files); only human has one hosted.
   `frequency/match.py` matches 73 to 98% of a tier's marks. A count is too low
   where ends differ by over 1 kb. Pictures before it goes live. Tell "C4 tube map
   key placement" before touching the thickness rows of graphKey.ts
3. **The word "deletion" in the tube map** goes with the rule above
4. **Dog chr15:17.12 Mb:** the inversion's arrow covers 25.5 kb, of which 15.8 kb
   are reversed (`pictures/dog15.mjs`). The label is right, the arrow is not
5. bandage-core 41.0.0 in panbandage and ggbandage, which are on 40.3.0 or older
6. An ADR for the rule above, once it is live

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
