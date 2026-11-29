---
name: reference-hard-to-see-in-tangles
description: At chr18 near the centromere, train one's drawing is more spread out and its reference path is hard to follow, because thickness follows haplotype count and few haplotypes walk the reference there
metadata:
  repo: bandage-core
---

# The reference path is hard to see in tangles

- **The owner's note, 29 November, on approving train one:** chr18 near the centromere may not be truly better. It is more "exploded" and dispersed, and the reference path is hard to see. That is faithful to thickness by haplotype count, but less good for seeing the reference. Not a blocker: "clearly chaotic region".
- Pictures: `walks8-evidence/sessions-20261129/band/chr18-20851501/RELEASED.png` against `DEFAULT.png`.
- **Why it happens:** where few haplotypes walk GRCh38, its nodes draw thin, so the rainbow line thins to a hairline among thicker grey bands.
- **Direction to test:** something that keeps the reference traceable without changing what thickness means, shown as BEFORE/AFTER at chr18 and at a plain locus. For example, a minimum drawn width or a casing for reference nodes, with the key saying so.
- **Constraints:**
  - rainbow means position;
  - thickness means haplotypes;
  - no forced-straight reference.
