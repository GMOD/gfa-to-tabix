---
name: jb2hubs-walks-twice-rows
description: Plan (14 December, Fable) for a page row naming haplotypes that walk the window twice ("Walks this whole stretch twice, once inverted"), in place of folding them into "with no call here"; needs a per-pass `passes` field in the reader, a raw-step check in the sweep and the nightly's twice-pass classes landed.
metadata:
  repo: graph-walks, jb2hubs, gfa-to-tabix
---

# A row for haplotypes that walk the window twice

After 14.2.0 the page puts NPIPA1's duplication carriers
(chr16:14,932,805-14,952,805) in "with no call here" or "not read whole
here", though the raw VCF genotypes them
(`jb2hubs-duplication-rows-read-as-no-call.md`).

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
- Nightly: land the twice-pass classes of branch `nocall-twice` (cfaf7cd:
  `twice-agree`, `twice-different`, `twice-unread`) and regenerate
  `expected.tsv`. The nightly holds no record at chr16 (all 503 nested under
  an over-long top-level record), so that locus rests on the sweep until
  that is read

Graph: no new mark; the row's swatch lights its members' threads. A visible
change: before/after and naive-reader review first.

Risks: a narrower window inside the stretch and a wider one catching its
end disagree; a budget-cut read showing one pass would put a haplotype in
"No change" (the sweep's raw-step count must catch it); per-pass changes may
split the row into many small ones.

First slice: `passes`, the one whole-window row with its two wordings, the
sweep check and plants, the nightly classes landed. First measure on ada how
many chr16 haplotypes meet the rule (the todo's 64 predates d70366a).
