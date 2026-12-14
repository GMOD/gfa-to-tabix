---
name: drop-index-format-1
description: The index's --format 1 (.segs.bed.gz and .links.bed.gz) is back-compat only; delete the option, its code and its mentions rather than marking it deprecated.
metadata:
  repo: gfa-to-tabix
---

# Drop the index's `--format 1`

- `src/cli.rs` still offers `--format 1`, which writes each index as a
  `.segs.bed.gz` and `.links.bed.gz` (checked 2026-12-14)
- The 2026-11-18 concept inventory found it back-compat only
- User pages describe only the current tool, so delete the option, its
  writer path and every mention in the README and `docs/`; check no hosted
  config or reader still asks for the two-file layout first
