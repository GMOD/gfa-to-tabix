---
name: graph-walks-release-check-copied-hg03239
description: graph-walks' release-check on the hosted HPRC file fails 5 tests, all "copied" contradictions on HG03239#1 at chr22 18.9, 19.0, 20.3, 20.7 and 21.0 Mb, identically on 14.1.0 and main 04d2c15; unfiled until 13 December, so the release gate has been red on a real-data check nobody read.
metadata:
  repo: graph-walks
---

# release-check is red on HG03239#1's copied stretches

- `pnpm release-check` with WALKS= the hosted f8 file:
  `Tests 5 failed | 23 passed (28)`; run and logs in
  `ada:~/work/agent-release-gw/`
- Every failure is a "copied" contradiction on HG03239#1 (chr22 18.9, 19.0,
  20.3, 20.7, 21.0 Mb); the lines are byte-identical on v14.1.0, so no
  recent change caused them
- To do: say whether the reader's `copied` or the check is wrong there, fix
  that one, and make a red release-check stop `preversion` if it does not
