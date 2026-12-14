---
name: graph-walks-call-rules
description: Where @gmod/gfa-tabix's call rules refuse or flip a call: two adjacent tandem copies and a forward jump read as passes and get no call, a zero-length flank has no vote on a chain's orientation (undocumented), and jb2hubs' second reads stop after one try, leaving haplotypes "not read whole" that one more read would hold.
metadata:
  repo: graph-walks, jb2hubs
---

# graph-walks call rules

## Calls refused next to tandem copies

Found by the 11 December review of graph-walks branch passed-twice. Both err
toward no call, never a false call.

- `closeSpan` (`walkDepartures.ts`) merges twice-passed spans that only
  touch, so two adjacent copies read as one span: `+1 +2 +2 +3 +3 +4` gives
  `passedTwice` [[100,700]] and no call at 100-600, though each end is
  crossed once; in forms this hides a 500 bp duplication against a haplotype
  deleting node 2
- Changing `>=` to `>` alone breaks the dispersed copy
  `+1 +2 +3 +4 +5 +2 +6`, where point 600 is crossed twice: the fix needs a
  crossing count per boundary
- A forward jump counted as a pass refuses node 4 in that same walk, which
  it walks once; vg deconstruct's top-level snarl would call it whole
- The test oracle (`callsAgainstWalks.test.ts`) checks soundness only, so it
  cannot catch a wrong refusal: give it named positive cases for these
- Optional snarl endpoints from the writer would settle where a site's ends
  fall (`../ideas/waiting-on-a-number/snarl-sites-from-the-writer.md`)

## A zero-length flank has no vote

- Since c15f7be (13.4.1) a chain's orientation comes from its stretches
  along the reference path that have length; a zero-length point counts only
  where the chain has nothing else
- So a chain whose only forward flank is a point reads as reference: a
  forward point at 900, 300 bp off the reference, then 1000-1700 walked
  against R gives `covered` [[1000,1700]] and no departures, where the
  forward point would say the walk turns round
- docs/structural-forms.md's Limits (beside "A window inside an inversion")
  should say so, with a test in walkDepartures.test.ts holding that case

## jb2hubs' second reads stop after one try

- The page's second reads, one per edge, stop where the second read joins a
  run further out: 23 haplotypes at chr18:15.56 Mb and one at chr17:26.59 Mb
  are "not read whole" that one more read would hold (13 December, reads in
  `ada:~/work/agent-pagetruth/`). True as stated, lost coverage
