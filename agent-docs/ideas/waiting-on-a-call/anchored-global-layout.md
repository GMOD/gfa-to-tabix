---
name: anchored-global-layout
description: Literature and PangyPlot point to one precomputed layout per chromosome that every window anchors to, which would make the picture identical across pans and sessions. It needs stored coordinates, a format change under ADR 0011 and its three reviews.
metadata:
  repo: gfa-to-tabix, bandage-core, jbrowse-plugin-graphgenomeviewer
---

# Anchor every window to one stored layout

- **The evidence** (`walks8-evidence/sessions-20261129/literature/review.md`):
  - drawing stability helps users revisit nodes and follow paths (Archambault & Purchase 2016; Ghani et al. 2012);
  - full stability or none beats medium stability (Purchase & Samra 2008);
  - PangyPlot ships a force layout anchored to precomputed `odgi layout` coordinates on HPRC;
  - gfaestus and waragraph draw from a stored `odgi layout`.
- **What we have:** the held-cut plan of 29 November (`sessions-20261129/hold-plan/`) is full stability inside a held cut and a fresh layout at handover. That is the "extremes" the literature favours, with rarer jumps and no format change.
- **What this idea adds:** no jumps at all, and the same picture from a bare link as from a session.
- **The costs:**
  - per-node coordinates in the file or a side file;
  - `odgi layout` takes about 50 minutes per HPRC chromosome;
  - the windowed fold must then draw onto fixed positions, so folded and collapsed nodes need a placement rule;
  - FMMM would stop being the layout, against the FMMM-everywhere ruling.
- **Waits on:** the owner's call, after the held cut has been seen. Being a format change, it needs ADR 0011 and three fresh reviews.
