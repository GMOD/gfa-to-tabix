---
name: click-to-open-moves-far-labels
description: Clicking a collapsed site open re-folds and re-lays out the whole cut, so labels far from the site appear and vanish and the scale jumps; click-to-open stays out of the plugin until one click changes one site
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# One click should change one site

- At chr7 (`walks8-evidence/sessions-20261129/click-open/chr7-206kb-BEFORE.png` against `AFTER.png`):
  - the "5.5 kb" label disappears, and "7.8 kb" and "1.8 kb" appear on the green stretch far from the clicked site;
  - every gene label rearranges;
  - the scale goes from 0.98 to 1.13;
  - the other 52 nodes move a median of about 50 px.
- **Cause:** `openSites` is in the cut key (`settingActions.ts:172-174`, `loadActions.ts:454`), so a click re-folds and re-lays out the cut.
  - The held layout keeps the cut and fold on a click, but still lays the graph out anew (`walks8-evidence/sessions-20261130/hold/chr7-site/`).
  - So the hold doesn't fix this.
- **Gate:**
  - explain the label changes away from the site and remove them;
  - then either pin the other nodes and lay out only the opened ones, or morph, with a measured bound across loci.
- Meanwhile the `sites` setting ships, as it did in plugin 10.16.0.
