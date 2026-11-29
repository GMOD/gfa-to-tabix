---
name: train-two-regions-and-synteny
description: After train one (released 29 November), the second train turns crossing sites into regions with a synteny on-ramp, finishes synteny's blockers, builds page rows on sites, and brings AMY1, LPA, KIR and CYP2D6 back as pages
metadata:
  repo: graph-fold, bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs, jbrowse-components
---

# Train two: regions, synteny and pages on sites

The design is the converged strategy of 28 November (Fable; probes in `ada:~/work/walks8-gates/agents/converge/`). It is in git history: `git show ecae0d5:agent-docs/handoffs/2026-11-27-claims-and-page-truth.md`, under "Converged strategy".

- **Regions.** A site is defined by where walks leave and rejoin the reference.
  - Sites whose replaced intervals partly overlap without nesting "cross". A connected group of three or more crossing sites is a region, collapsed by default and openable.
  - Measured crossing pairs: chr7, CYP2D6, C4, chr15, CFHR and GSTM1 have 0; RHD 2 sites; KIR 6; LPA 19; AMY1 33–37; chr18 58–59; chr20 61–62.
  - A collapsed region shows each haplotype's own length between its outer ends. LPA gives a 5.5 kb ladder from 31 to 175 kb.
  - graph-fold needs crossing groups, with the read widened to a region's ends, and a count of walks not read across a region.
- **Site against bubble first, as a study, not a build.** Use `vg snarls`; the slices carry no rGFA tags and BubbleGun isn't installed.
  - Cut a chr18 slice; `walks8-evidence/fab8f323/truth-slice/` has only `kiv2` and `c4`.
  - "Agree" means each crossing-site group's reference hull equals one top-level snarl or chain interval. If they agree, keep sites; if not, don't build the region tier.
  - Related: `ideas/waiting-on-a-call/complete-adjacency-for-a-bubble-layer.md`.
- **Synteny is what a region opens.** It sits below the graph on copy-number pages and is never a page by itself.
  - Step 1 is built and unreleased: plugin branch `synteny-neighbours`, b45a94b0, in `~/src/jbpgv-synteny`, from 10.15.0. It is our own lane-pair aligner, with no gbz-base. AMY1 adjacent-pair coverage goes from 26–40% to 100%.
  - Pictures are in `walks8-evidence/sessions-20261128/synteny-step1/`.
  - Rebase it onto plugin 10.16.0.
  - Blockers, in order:
    - lane chips off: jbrowse-components `MultiWaySyntenyDisplay/laneHeader.ts` `laneHeaderRows`, a one-line change;
    - a key line saying a ribbon joins sequence on the same graph node;
    - one bp scale across rows;
    - one representative row per fold route, most-carried first, with its count;
    - paler secondary ribbons (`ribbons.encoding.opacity` keyed on `pairing`);
    - gene models per row, which need naming's GenArk join (`name-off-reference-sequence.md`).
  - The owner's minimum: ribbons between adjacent rows plus gene models per row. No walk lanes or walk rows otherwise.
- **Pages:**
  - **CYP2D6:** its row "13.7 kb insertion" is two insertions 1 bp apart (12.2 kb and 1.56 kb) that gfa-tabix joins into one. Fix the join, or hold the page until rows-on-sites reads it as two. It was still listed after the 29 November deploy.
  - **RHD and GSTT1:** inversion rows light nothing visible in the graph. The real fix is that a lit row's links draw in its colour.
  - **Row wording:** "inversion" only where the walk steps the same reference nodes reversed with 0 bp net, and "duplication" goes. That needs an owner tick.
  - **AMY1, LPA, KIR, HLA, FLNA and MNS** come back once synteny rows exist. HLA, FLNA and MNS each need an item or a stated decline.
  - jb2hubs `LANE_HEIGHT_PX` 40 → about 110.
- **Underbuilt:**
  - the window dependence of open sites and of graph-fold `chain.ts:109-125`;
  - tube maps, which read graph-fold API removed in 2.0.0 and stay on 1.x.
