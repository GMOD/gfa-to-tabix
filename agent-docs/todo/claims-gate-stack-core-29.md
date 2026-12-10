---
name: claims-gate-stack-core-29
description: The claims sweep's published stack (stack/package.json) still pins bandage-core 28.0.2; move it to 29.0.0 and confirm plant.sh's core plants still find their source lines.
metadata:
  repo: gfa-to-tabix
---

# The claims sweep's stack on bandage-core 29.0.0

- `docs/walks-container/checks/claims-sweep/stack/package.json` pins
  `@jbrowse/bandage-core` 28.0.2, so the scheduled sweep and a gate run with no
  `--core` read 28's words; templates.tsv lists both 28's and 29's
- plant.sh's sitelength, sharecount and readcount plants patch core's built
  chunks by exact source line; after the bump each must still match once and
  turn the sweep red on its own check
