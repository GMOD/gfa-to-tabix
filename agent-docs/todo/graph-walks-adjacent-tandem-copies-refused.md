---
name: graph-walks-adjacent-tandem-copies-refused
description: @gmod/gfa-tabix 14's calledOver refuses a call over two adjacent tandem copies whose ends are each crossed once (`+1 +2 +2 +3 +3 +4` gives passedTwice [[100,700]] and no call at 100-600), and counts a forward jump as a pass so `+1 +2 +3 +4 +5 +2 +6` gets no call at node 4; both err toward no call, never a false call.
metadata:
  repo: graph-walks
---

# Calls refused next to tandem copies

Found by the 11 December review of graph-walks branch passed-twice.

- `closeSpan` (`walkDepartures.ts`) merges twice-passed spans that only
  touch, so two adjacent copies read as one span and a site whose ends are
  each crossed once gets no call; in forms this hides a 500 bp duplication
  against a haplotype deleting node 2
- Changing `>=` to `>` alone breaks the dispersed copy
  `+1 +2 +3 +4 +5 +2 +6`, where point 600 is crossed twice: the fix needs a
  crossing count per boundary
- A forward jump counted as a pass refuses node 4 in that same walk, which
  it walks once; vg deconstruct's top-level snarl would call it whole
- The test oracle (`callsAgainstWalks.test.ts`) checks soundness only, so it
  cannot catch a wrong refusal: give it named positive cases for these
- Optional snarl endpoints from the writer would settle where a site's ends
  fall (`../ideas/waiting-on-a-number/snarl-sites-from-the-writer.md`)
