---
name: jb2hubs-walks-twice-rows
description: Where jb2hubs' pangenome page places haplotypes: a planned row naming those that walk the window twice ("Walks this whole stretch twice, once inverted") in place of "with no call here", since the raw VCF genotypes NPIPA1's duplication carriers; plus six haplotypes the VCF calls that the page leaves out of rows, and placement resting on gfa-tabix's site span ("no call here" for aligned haplotypes through a widened site).
metadata:
  repo: graph-walks, jb2hubs, gfa-to-tabix
---

# Placement: haplotypes that walk the window twice, and others left out

## A duplication reads as "no call"

At chr16:14,932,805-14,952,805 the haplotypes that pass the window twice
(the reader's `passedTwice`; 64 on 13 December, before d70366a) sit in
"with no call here" or "not read whole here", or in rows named only by
no-call places ("no call at 14.933 Mb, no call at 14.944 Mb, …"). True, and
silent on the duplication they carry. A wider read puts the copy at
14,928,651-14,961,008 or beyond. Per-haplotype reads:
`ada:~/work/agent-pagetruth/`.

The raw VCF genotypes them: at 14,951,768 HG00232#2 is 0 and HG00099#1 is 1,
each passing the site twice. Per haplotype's own steps against the raw VCF,
13 December (`ada:~/work/agent-nocall/`):

| window | twice-passed hap × site | passes agree, GT is it | passes differ, GT is one | GT `.` | GT neither |
|---|---|---|---|---|---|
| chr16:14,932,805-14,952,805 | 44,354 | 42,657 | 1,611 | 86 | 0 |
| chr22:18,682,622-18,782,622 | 242,551 | 193,379 | 44,994 | 4,178 | 0 |
| chr1:108,382,573-108,482,573 | 921 | 884 | 37 | 0 | 0 |

- vg deconstruct does not make "no call": its genotype is always one real
  pass's allele, never REF where the passes differ. "No call" is
  overcautious; a checkable statement is "two copies here" with each pass's
  allele
- The rule is restated in the reader (`calledOver`, graph-walks
  `walkDepartures.ts:196`, used at `structuralForms.ts:843`,
  `formsCheck.ts:320`), the page (`pangenomeWalkForms.ts:620`), the sweep
  (`hubsTruth.mjs` `calledAt`) and the nightly (`vcf-nightly.mjs`
  `coverage`), so no gate can contradict it

## Plan (14 December, Fable): a row for haplotypes that walk the window twice

Statement:

- "Walks this whole stretch twice, once inverted", or "Walks this whole
  stretch twice" where both passes run one way. Not "second inverted":
  which pass is second follows `readsBackToFront`, which depends on the read.
  Not "two copies": a count, which comes from the VCF
- Later: each pass's changes of the floor or more, "…; 57 bp insertion in
  both" or "in one"

Reader (graph-walks):

- `passedTwice` cannot carry it: it means two or more, drops strand and
  pools every path of a haplotype (`passesTwice`,
  `src/walkDepartures.ts:171-193`); `copied` exists only for a tandem jump
  back (`readPath`); an inverted pass folds into a crossing's `invertedBp`
  (`chainCrossings`). Strand per pass lives in `ChainEvent.reversed`
  (`pathEvents`)
- Add optional `passes: { span, path, against }[]` on
  `HaplotypeDepartures`, one per stretch on R per chain; `calledOver` stays

Row rule (jb2hubs `pangenomeWalkForms.ts`): exactly two passes, from one
path, each spanning the whole window, no `loaded: false` departure touching
it, `covered` holding it; keyed by the unordered set of strands. Three or
more passes, partial spans and two-contig cases stay "with no call here".

Checks:

- Sweep: count passes and strands from each member's raw steps, never from
  `passes`; plants: a reader dropping `against`, one admitting a three-pass
  haplotype
- Nightly: land the twice-pass classes of branch `nocall-twice` (cfaf7cd,
  unpushed: `twice-agree`, `twice-different` red, `twice-unread` red; on
  14.1.0 over four windows all 229,305 former reader-empty calls agree, and
  reading a neighbour's steps gives 28 `twice-different`) and regenerate
  `expected.tsv`; centromere cost unmeasured. The nightly holds no record at
  chr16 (all 503 nested under a top-level record whose line is too long), so
  that locus rests on the sweep until that is read

Graph: no new mark; the row's swatch lights its members' threads. A visible
change: before/after and naive-reader review first.

Risks: a narrower window inside the stretch and a wider one catching its
end disagree; a budget-cut read showing one pass would put a haplotype in
"No change" (the sweep's raw-step count must catch it); per-pass changes may
split the row into many small ones.

First slice: `passes`, the one whole-window row with its two wordings, the
sweep check and plants, the nightly classes landed. First measure on ada how
many chr16 haplotypes meet the rule (the 64 predates d70366a).

## Haplotypes the VCF calls and the page leaves out of a row

From the 9 December comparison over the featured loci; rechecked 10 December
on @gmod/gfa-tabix 13.4.1 with jb2hubs truth-1210, all six still out.
Recheck on @gmod/gfa-tabix 14.2.0.

- FCGR (chr1:161495001-161640000), "81 kb deletion and 2 more changes": 36 on
  the page, 37 in the VCF; HG005#2 (allele 46 at 161,510,085 deletes all
  81,325 bp, GT 45|46). Not a page fault (probed 10 December): HG005#2 has
  two paths over the stretch, one deleting the 81 kb and one walking
  161,536,915-161,613,097 of it, so gfa-tabix's `covered` leaves
  161,536,913-161,613,097 out (two copies, no call, as `coveredOnce`
  documents) and the page writes "no call" there. The VCF genotypes one of
  the two paths
- FCGR, "82 kb insertion at 161.61 Mb": HG02273#1 (GT 30|0 at 161,613,097),
  unplaced on the page
- GSTM1, "18 kb deletion": HG03521#2 (GT 1|1), unplaced; the card reads 305
  where the VCF gives 306
- HBA, first row: NA20762#2, unplaced
- chr1:146,949,995-146,999,994: HG01252#1 and HG03874#2, among the page's
  "not read whole"
- A VCF genotype at a site means the haplotype's path crosses the whole site;
  what settles each is the haplotype's path pieces around the window in the
  GBZ

## "No call here" for haplotypes that are aligned

- Who the page counts as placed, with every "of M", share, "in no row above",
  "no call here" and "not read whole here", still comes from gfa-tabix's
  `structuralForms`
- A 9 December review built 30 haplotypes aligned over 98% of a window with
  a fully read 5 kb deletion that become "30 with no call here" when another
  group's 30 kb deletion widens the site across their contig break; the
  claims sweep's bounds accept it. Synthetic input only: find whether a real
  window shows it, rechecking on @gmod/gfa-tabix 14.2.0
- Candidate fix: place a haplotype by its own covered stretch of the window,
  in the page and by the checker's own code, so nothing on screen rests on a
  site's span
