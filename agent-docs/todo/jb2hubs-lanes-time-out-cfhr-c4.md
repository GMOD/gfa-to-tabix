---
name: jb2hubs-lanes-time-out-cfhr-c4
description: jb2hubs' check-pangenome-graphs fails 2 of 12 HPRC examples, cfhr and c4, with "The lanes did not draw in 18 s", on @gmod/gfa-tabix 14.1.0 from npm as on the next candidate.
metadata:
  repo: jb2hubs
---

# The lanes of cfhr and c4 do not draw in 18 s

- Seen 13 December in the release gates for the edge-touch candidate, run
  on ada (`~/work/agent-release-gw/`), and the same on 14.1.0
- To do: time the two in a browser; a slow read is a user-facing fault, a
  tight timeout a check fault
- 14 December: all 12 examples, cfhr and c4 included, passed on staging
  and production after the 14.1.1 deploy, so the timeout comes and goes;
  time the two before treating it as either kind of fault
