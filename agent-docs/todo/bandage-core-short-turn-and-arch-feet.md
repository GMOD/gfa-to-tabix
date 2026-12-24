---
name: bandage-core-short-turn-and-arch-feet
description: Under stress, an inversion turn under 33 px still lies on the band unmarked (GSTT1's 2.2 kb turn reads as the skip arch overshooting), and GSTT1's arch feet kink. Filed 2026-12-18 from the Fable picture review of bandage-core 32.0.0.
metadata:
  repo: bandage-core
---

# Short turns and arch feet under stress

Since this was filed the limit fell from 33 to 12 px (`TURN_MIN_PX`,
bandage-core `src/util/edgeCurves.ts`), and an inversion is drawn as a rail. Look
at GSTT1 again before anything else; the kinked feet have not been rechecked.

32.0.0 loops an inversion round the stretch it turns only where the stretch
spans 33 px or more. GSTT1 (chr22, unfolded, stress) has a 2.2 kb turn at
the right foot of its 37.2 kb arch: it lies on the band with no key row, and
the arch looks like it ends about 35 px late. Any mark for it is a new
visible element, so it goes to the owner as BEFORE/AFTER first.

Both feet of GSTT1's arch also have a small S-kink that RHD's 70.3 kb arch
does not.
