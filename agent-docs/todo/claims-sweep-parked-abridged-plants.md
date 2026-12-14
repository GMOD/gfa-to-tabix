---
name: claims-sweep-parked-abridged-plants
description: The claims gate's abridgedcount and abridgedgroups plants are parked; every gate window whose graph abridges a walk now trips jb2hubs' "too complex" message, so no window shows the line they test.
metadata:
  repo: gfa-to-tabix
---

# Parked abridged-walk plants

`hubs-plant.sh` still defines `abridgedcount` and `abridgedgroups`. However,
`gate.sh` no longer runs them: chr1:146.95 Mb, the only gate window whose
drawing listed haplotypes "drawn in part by length alone", folds to over 25
nodes. Every window the scope run found with that line does the same, so
the page shows the message there.

Find a window where the line shows and the message does not, and run both
plants there. If no such window exists, the page should drop the line, and
the plants can go with it.
