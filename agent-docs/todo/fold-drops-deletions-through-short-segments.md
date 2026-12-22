---
name: fold-drops-deletions-through-short-segments
description:
  The fold sized each allele alone, so a large change whose route runs through several small alleles was folded away, at 45 to 2,181 places in each of seven hosted graphs. gfa-to-tabix 6.4.0 and bandage-core 34.1.0 keep them, and the hosted tiers are rebuilt; the site's switch to them waits on a gate run. Both still cut some of the changes they kept, which 6.4.1 mends in the fold; core's half, the plugin and tiers folded by 6.4.1 are to land. Some smaller losses remain.
metadata:
  repo: bandage-core, gfa-to-tabix
---

# The fold drops large changes made of several small alleles

`content()` in `src/fold.rs`, as `alleleContent` in bandage-core, sizes an allele by
its own length or the reference it hangs across. A route that leaves the reference,
runs through two or more small alleles and lands 10 kb on, or is 10 kb itself, is no
one allele, so every part folds.

## How often (12-21)

Each graph folded under 10 kb, its rows equal to the anchored tier hosted 12-21, and
every haplotype's steps read against what the fold dropped. "Places" leaves out
routes whose like the tier already draws and merges overlapping ones.

| graph | places | deletion / insertion / swap | 20 kb+ | 100 kb+ | in 2+ haplotypes | share of all carried changes of 10 kb+ |
|---|---|---|---|---|---|---|
| HPRC | 80 | 14 / 53 / 13 | 12 | 2 | 37 | not measured |
| cattle | 45 | 1 / 34 / 10 | 3 | 0 | 15 | 2.0% |
| mouse | 540 | 28 / 333 / 178 | 18 | 2 | 181 | 7.6% |
| tomato | 2,181 | 330 / 874 / 976 | 205 | 13 | 433 | 5.4% |
| fly | 312 | 27 / 110 / 170 | 22 | 3 | 49 | 13.7% |
| arabidopsis | 242 | 66 / 96 / 80 | 30 | 2 | 88 | 7.9% |
| rice | 562 | 126 / 336 / 92 | 70 | 10 | 284 | 2.3% |

- **HPRC is counted another way.** Its walks are on the base-level graph, so a route
  has a carrier where the events file has a row with its ends and size. On cattle,
  mouse and tomato that rule finds 82 to 87% of the exact carriers, so 80 is low.
  HPRC's raw VCF has an allele of like size at 64 of the 80
- **Routes nobody takes are few** where both ends are on the reference: 0 of 41
  groups in cattle, 12 of 483 in mouse, 51 of 2,093 in tomato

## The viewer folds the same way

Core folds every cut it draws with the same rule, so the fine file loses these too:
of 12 HPRC places at 1,500 bp per px, the tier draws 0 and the fine file 1. The
hosted tracks cut walks up to 1,000 bp per px, so there only wider views are
affected. A graph-file track without walks loses them at every zoom.

- The events file has 2 of the 80 HPRC places and draws them only in views of about
  1.4 to 1.8 Mb. It draws nothing under 60 px, which is 60 kb where the tier takes
  over. No other graph has one
- `scripts/coarse-tier-lists/` added one by hand, chr15:84.43 Mb, and lost it in 6.4.0,
  whose fold keeps it
- `check-tier.sh` looks for false drawing and reads only the reference from the
  source, so it passes every tier above. `check-tier-source.py` looks for what is
  missing, and since 12-21 for these routes: it fails the hosted HPRC, cattle, mouse and
  tomato tiers and passes the four folded by 6.4.0

## The fix, in gfa-to-tabix 6.4.0

After the fold by single alleles, take each dropped segment with its two shortest ways
back to the reference, in by one side and out by the other. Where that route or the
reference it replaces reaches `--below`, keep it; of the routes between the same two
places, keep the largest (`src/fold_routes.rs`). The owner chose it on 12-21:
correctness matters more than bytes.

| graph | rows | bytes | refold at 42.7 kb: changes lost, today / fix |
|---|---|---|---|
| HPRC | +6% | +7% | 8 of 2,092 / 39 of 2,174 |
| cattle | +4% | +4% | 1 of 313 / 3 of 321 |
| mouse | +14% | +14% | 1 of 1,067 / 28 of 1,112 |
| tomato | +10% | +10% | 13 of 3,298 / 195 of 3,665 |
| fly | +42% | +47% | 0 of 123 / 5 of 135 |
| arabidopsis | +43% | +57% | 0 of 242 / 1 of 252 |

- With it in the fold and in core, 8 of the 12 HPRC places draw at 1,500 bp per px
  and all 4 large enough at 3,600; in the fold alone, 4 and 2; in core alone, 0
- It keeps 90% of the sequence of 77 to 100% of the lost deletions and 49 to 84% of
  the 10 to 20 kb insertions
- Refolding a tier at 200 kb loses more: 26 of HPRC's 126 changes, against 0 of 82
- A port in a scratch copy of core 33.7.0 gives the same rows on whole HPRC, cattle
  and mouse and on 1,500 random graphs

Tried and dropped:

- One largest route per group: keeps fewer deletions
- Every route: doubles fly and triples arabidopsis, since each small variant inside a
  long insertion makes a route as long
- Ways back measured through kept alleles too: mends most of the second loss below, at
  42 to 65% more rows on a minigraph tier, but draws changes nobody has. Of what it
  adds, 56% is taken by a haplotype in tomato, and 953 of 2,251 at 50 kb or more. For
  the fix that is 78%, and 26 of 28; for the tiers before it, 94%

**The region fold does not cover this.** It merges separate small changes that sit
side by side. In mouse 522 of the 540 places have no such neighbours within 1 kb and
295 none within 10 kb. It also needs walks, which the rGFA sources lack. Of the two
flat-line places, chr15:20.10 Mb has one chain, 54 kb; chr15:20.34 Mb has none.

## Where it stands (12-21, 22:02 EST)

- **bandage-core 34.1.0**, on npm, has the port, `largeRoutes` in `src/foldVariants.ts`.
  `parity-fold.sh` runs against it, with two fixtures that core 33.7.0 fails
- **The hosted tiers** are uploaded as `<name>.routes.fold10000`, and jb2hubs
  10104e9e6cba points the eight configs at them. The tiers before stay hosted
- The owner approved before-and-after shots of human, mouse, fly and arabidopsis.
  Dog, cattle, rice and tomato were shot after that: dog, cattle and rice draw as
  before in the views taken, and tomato gains a few marks

## Left to land

1. The plugin on core 34.1.0, live under `latest/` ("Visualization bugs and misleading
   output" has it, and ggbandage's bundle)
2. The configs go live with the /pangenomes gate run of "Population-specific SV walk
   patterns", after 22:50 EST
3. Fly chr2L:6-8 Mb draws a flat arch with a narrow one crowded against it near
   6.43 Mb, about an 18 kb stretch (6,426,911-6,445,118) that a link skips, where the
   tier before drew a taller arch and a loop under the line. Not traced: the layout
   may be at fault, not the tier

4. bandage-core's half of the next section, on its branch `fold-sided-ways`, then the
   plugin on it and the eight tiers folded by 6.4.1, together: with either alone the
   view still loses those links. Then move the pins in `parity-fold.sh`,
   `check-tier.sh` and core's `.github/actions/gfa-to-tabix`, and add a fixture with a
   small skip along one contig, which core 34.2.0 fails

## The fold cut what it kept (12-21)

Two faults in 6.4.0 and before, in both folds:

- **It dropped links it needed.** Every link that skips less than `--below` along one
  sequence went, among them the only link holding a change together. Links lost that
  left an end bare: HPRC 245, cattle 22, mouse 66, tomato 452, fly chr2L 153,
  arabidopsis Chr1 242. Haplotypes walk 19 of cattle's, all of mouse's and 448 of
  tomato's. Cattle's 62 kb insertion at chr2:132,589,153 was in no window at all
- **A way back could turn around** inside a segment, which no haplotype does, and the
  real way was folded. Of the 799 ends of 10 kb+ alleles that HPRC's tier lost to both
  faults, 159 were drawn 10 kb or more from the nearest place the graph lets them land

Now a way back goes into each segment by one end and out by the other and changes
sequence the fewest times, and a small skip off the reference goes only where the tier
joins its ends in under `--below` without it. Rows against 6.4.0: HPRC +1%, cattle and
mouse the same, tomato -2%, rice -10%, fly -21%, arabidopsis -29%, dog -33%. By length alone, the correct ways back cost +28% on
HPRC and +304% on arabidopsis Chr1. Folding a tier again differs from folding its graph
at the larger size on 49 of 4,106 random tangles, against 1,635 for 6.4.0, and on 530
of 3,374 graphs built from random haplotypes, against 920.

Routes of small alleles are searched twice, by fewest changes of sequence and then by
length: with the first search alone HPRC, mouse and tomato each lack some and fail
`check-tier-source.py`.

`check-tier-source.py` read the graph's links as the tier's and passed all of this. It
now compares every link between places the tier holds, and where each large allele leads
on from to the reference, each way along it. Scripts: `ada:~/claude-scratch/tier-audit-1221/`.

## Not covered

- **A piece no haplotype could enter from the reference** can lose the link that held it.
  Where the only thing past a large allele's end is another kept allele's dead end, the
  small segment between them folds and the end is drawn bare. In 2,340 windows cut from
  haplotype-built graphs, 12 of 5,740 large alleles had such an end, against 9 before
- **A small segment that joins two chromosomes** folds, where a bare link between them
  stays. The same in 6.4.0
- **The search for small skips to keep grows with their square.** 3,000 skips inside one
  300 kb insertion take core 3 to 5 s; no real window is known to come near. Dropping a
  skip unsearched where both ends lie in one large allele and no way back uses it cut
  that to 52 ms, but changed the rows of 1 of 1,400 graphs
- **Shortest ways miss some:** where x and y each also land beside the reference between
  them, neither one's shortest way spans it, and `s1>x>y>s3` still folds. Not counted
- **A second loss:** a route through a kept allele and a dropped one,
  where the allele stays and the deletion it makes does not. Counting ends and size
  strictly: 18 in cattle, 102 in mouse, 1,062 in tomato, 53 in fly
- Dog has no counts of what was lost. Rice has no cost figures. Fly's and
  arabidopsis' were measured just before a last correction, which refuses a route that
  repeats a segment; it moved cattle by 13 rows and HPRC, mouse and tomato by none
- The largest places can be assembly or alignment errors. HPRC's top two, on chr14
  and chr2, are in IGH and IGK, have one haplotype each and no VCF allele their size
- In the counts above, "draws" means core's folded graph holds the change

Data, scripts and per-place lists (`*.sites.jsonl`):
`ada:~/claude-scratch/chained-fold-1221/`.
