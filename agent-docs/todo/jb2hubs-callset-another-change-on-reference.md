---
name: jb2hubs-callset-another-change-on-reference
description: On jb2hubs' callset-sourced pangenome pages the "another change" mark (was "rarer change") can sit on a haplotype that matches GRCh38: pangenomeSvStates.ts gives OTHER_STATE to any call that is not common at a site whose majority has no call, the reference state included; read from the code on 9 December, seen on no page, and the claims sweep renders no callset page.
metadata:
  repo: jb2hubs
---

# "Another change" on a haplotype with no change

- `pangenomeSvStates.ts`, the form key: a state that is not in `site.common`,
  not missing and not placed becomes `OTHER_STATE` where the site's majority
  is missing, and `OTHER_STATE` draws as the `rarer` mark
- If the reference state is under `minCarriers` there, a haplotype matching
  GRCh38 gets the mark, whose hover says "Another change here that this row
  does not name"
- Find a window that shows it, or prove the reference state cannot be rare
  where the majority has no call; the sweep's callset pages are listed in
  `claims-sweep-unseen-page-states.md`
