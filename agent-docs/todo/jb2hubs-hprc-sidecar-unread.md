---
name: jb2hubs-hprc-sidecar-unread
description: Since jb2hubs callset-truth (11 December) the HPRC page never reads its svStatesUrl sidecar, so its build and restore scripts and the `restored` parsing serve nothing; make svStatesUrl optional and remove them.
metadata:
  repo: jb2hubs
---

# HPRC's sidecar is no longer read

- `readStructuralForms` takes the walks wherever a dataset has `walksUrl`,
  with no fallback, so HPRC's `svStatesUrl` (`pangenomeDataset.ts:266`) is
  never read
- Nothing else in `website/src` or `scripts` reads it: make the field
  optional, drop HPRC's sidecar build and restore steps, and check the
  hosted file is not cited elsewhere before removing it
