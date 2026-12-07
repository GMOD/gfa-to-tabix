---
name: jb2hubs-headline-names-one-size-counts-all
description: jb2hubs' headline "Largest common change: X, in N%" names one size of a change and counts every haplotype with a change of loosely that kind there; at 14 of the 103 claims-sweep windows whose headline names a change, N is 10 or more points over the haplotypes whose form carries X within 10%, up to "5 bp replaced by 87 bp, in 100%" where 45 of 462 do. False text on the hosted page; the claims sweep does not check it.
metadata:
  repo: jb2hubs, gfa-to-tabix
---

# The headline names one size and counts every size

At chr8:40,885,235-40,905,235 on jb2hubs main 7eb787fd the headline reads
"Largest common change: 5 bp replaced by 87 bp, in 100% of haplotypes aligned
there". The rows below it hold 396 haplotypes with "5–6 bp replaced by 59–61
bp", 45 with "5 bp replaced by 87–101 bp" and 7 with "5 bp replaced by 73–74
bp": 45 of 462 carry the change the headline names.

## Causes

- `stateCarriers` (`pangenomeWalkForms.ts`) counts a placed haplotype as
  carrying a change where each of its own sides is within
  `max(SIDE_SLACK_BP, SIDE_SLACK × side)` (50 bp or 10%) of the change's.
  Under about 500 bp the 50 bp wins, so a 5→60 bp haplotype carries the
  5→87 bp change: every change at that site gets all 462 carriers.
- `headline` (`pangenomeProse.ts`) takes the largest change whose
  `similarCarriers` reach 5% of those aligned, then among changes `similar` to
  it the one with most carriers; with carriers tied it names the largest, and
  states the pooled `similarCarriers`. At chr17:26,848,696-26,948,696 it says
  "55.7 kb replaced by 62.4 kb, in 96%", where 7 of 446 haplotypes' forms carry
  a change within 10% of that and the rows name 55.7 kb replaced by 56.3–56.6 kb.

## Over the 480 claims-sweep windows

103 headlines name a change. Against the haplotypes whose form has a mark
`similar` (same kind, within 10%, overlapping) to the named one:

- 50 state a higher share; 20 by 5 points or more, 14 by 10 or more
- worst: chr17:26.85 Mb 96% vs 2%, chr8:40.89 Mb 100% vs 10%, chr14:103.35 Mb
  72% vs 9%, chr6:144.35 Mb 63% vs 2%, chr1:237.58 Mb 88% vs 34%, chrY:11.57 Mb
  "639 kb insertion" 53% vs 10%

Form marks give a form's sizes, not each haplotype's own; the check to build
reads each haplotype's own sides (`ownSides` in `claims-sweep/hubs.mjs`).
Study script and per-window output, on jb2hubs main 7eb787fd:
`claims-sweep/headline-share-study.mjs` and
`claims-sweep/results-20261207-headline-share.jsonl` (`inSimilarForms` is the
form-mark count, `similarCarriers` the headline's).

## To do

The lead sentence is off the page since jb2hubs 8418eaf7 (release 20261207T205839Z);
`row:headline-carriers` holds it if it returns.

- `stateCarriers`, `changesByCarriers`' `members`/`carriers`/`similarCarriers`
  and `alignedAt` now feed only tests: cut them, or rebuild the true count on
  them, so nothing reads the inflated number again
- A screen-reader user no longer hears the main departure; bring it back
  counted as the rows count (exact-form share, worded like the row label)

- With the sentence back, a plant for `row:headline-carriers` in `gate.sh`
- The fix in jb2hubs: count a change's carriers without the 50 bp floor where
  the headline states them, or name the pooled sizes as a range the way rows
  do ("5–6 bp replaced by 59–101 bp"); which, and whether the row hovers'
  counts share the cause, needs a look at the hovers over the same windows
- False text on the hosted page: one technical and one user-view Fable review
  before the fix lands (approval-checkbox-artifact)
