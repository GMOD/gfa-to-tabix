---
name: jb2hubs-callset-rows-unprovable-claims
description: jb2hubs' callset-sourced pangenome pages (the seven species with no walk file) keep the grouping walk pages dropped on 9 December ("another change", "N versions grouped here, differing by smaller changes", size ranges), and no claims sweep renders them; the HPRC page has read only walks since 11 December.
metadata:
  repo: jb2hubs
---

# Callset rows still say what walk rows no longer do

- Decide per claim: hold it against the callset, or remove it as on walk
  pages
- The callset reader's rare fold folds no state at `minCarriers` 1, which
  every dataset that reads a sidecar has (11 to 47 haplotypes), unless a
  sidecar file itself carries a rare state, unchecked; if none does, the fold
  and "another change" are dead on every page and go
- The reader still handles `_`, "another route" (`PLACED_STATE`, the
  `bypassed` mark, its key text), which only HPRC's sidecar wrote and no page
  reads since jb2hubs 6ab1fef4: remove it with its claims strings
- A sweep route that renders one callset page is what lets either removal be
  checked (`claims-sweep-unseen-page-states.md`)
- Related: `jb2hubs-callset-another-change-on-reference.md`,
  `claims-sweep-unseen-page-states.md`
