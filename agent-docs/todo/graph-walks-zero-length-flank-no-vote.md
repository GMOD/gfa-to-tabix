---
name: graph-walks-zero-length-flank-no-vote
description: Since @gmod/gfa-tabix 13.4.1 a zero-length point has no say in a chain's orientation, so a chain whose only forward flank is such a point reads as reference; docs/structural-forms.md's Limits should say so, with a test that pins it.
metadata:
  repo: graph-walks
---

# A zero-length flank has no vote

- c15f7be (13.4.1) decides a chain's orientation from its stretches along the
  reference path that have length; a zero-length point counts only where the
  chain has nothing else
- So a chain whose only forward flank is a point reads as reference: a
  forward point at 900, 300 bp off the reference, then 1000-1700 walked
  against R gives `covered` [[1000,1700]] and no departures, where the
  forward point would say the walk turns round
- docs/structural-forms.md's Limits (beside "A window inside an inversion",
  around lines 209-213) should say a zero-length flank has no vote, with a
  test in walkDepartures.test.ts holding that case
