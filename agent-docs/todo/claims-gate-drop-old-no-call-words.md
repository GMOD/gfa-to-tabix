---
name: claims-gate-drop-old-no-call-words
description: The claims gate still accepts "not aligned" and "aligned to only part of this window", jb2hubs' words before 2026-12-11, so a page that went back to them would pass.
metadata:
  repo: gfa-to-tabix
---

# Drop the gate's old words for no call

- `docs/walks-container/checks/claims-sweep/templates.tsv` keeps the rows with
  the old words beside the new ones (its header comment names them), and
  `hubsTruth.mjs` reads the old as the new (`said`, `NO_CALL_PART`).
- They were kept so the gate passed on both the deployed page and the new one.
- Remove them, then run `gate.sh` on ada.
