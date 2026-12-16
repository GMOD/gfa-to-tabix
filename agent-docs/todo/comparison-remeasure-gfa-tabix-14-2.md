---
name: comparison-remeasure-gfa-tabix-14-2
description: The gbz-base and gfaidx comparison was measured with @gmod/gfa-tabix 14.1.2 and 14.2.0 is out; behind.tsv allows that one lag so CI runs its later checks, and a rerun on ada removes the row.
metadata:
  repo: gfa-to-tabix
---

# Re-measure the comparison with @gmod/gfa-tabix 14.2.0

- `docs/comparison/scripts/check-versions.py` failed CI from 2026-12-16, which
  also kept `scripts/check-walks.sh` from running after it
- `docs/comparison/results/behind.tsv` allows the pair 14.1.2 and 14.2.0 alone,
  so the next minor release fails the check again
- Rerun the scripts in `docs/comparison/scripts`, then delete the row and this
  file. The check fails on a row that no longer applies
