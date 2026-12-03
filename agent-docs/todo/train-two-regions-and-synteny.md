---
name: train-two-regions-and-synteny
description: After train one (released 29 November), the second train turns crossing sites into regions with a synteny on-ramp, finishes synteny's blockers, builds page rows on sites, and brings AMY1, LPA, KIR and CYP2D6 back as pages
metadata:
  repo: graph-fold, bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs, jbrowse-components
---

# Train two: regions, synteny and pages on sites

## Next, in order (as of 3 December)

- **Plan, 3 December** (Fable planner; owner's calls pending: start synteny now, regions A2 or C, segdup gene names): https://claude.ai/artifact/4jkjFoeJH1sf21XLbsKUSZ. Probes in `ada:~/work/walks8-gates/agents/train2-plan/`. CYP2D6's join is graph-walks' designed 50 bp rule, so the fix is rows reading sites.

- **Synteny step 1 onto current main.** Plugin branch `synteny-neighbours` (b45a94b0) was cut from 10.15.0 and is unmerged; rebase it onto 10.26.0 in a worktree under `.claude/worktrees/`. Then the blockers below, in their order: lane chips off, the same-node key line, one bp scale, one row per fold route with its count, paler secondary ribbons, gene models per row. This is the replacement walk rows wait on (the owner dislikes walk rows; memory `no-walk-lanes`).
- **The region call.** The 29 November study failed its own criterion: window-derived hulls are not the regions. The data points to regions as top-level snarls supplied by the writer, which is a format addition. Put it through ADR 0011 and three fresh Fable reviews, or decide to drop the region tier. Don't build regions before that call.
- **CYP2D6's joined insertion.** Fix gfa-tabix's join of two insertions 1 bp apart, or hold the page.
- **Pages back.** AMY1, LPA, KIR, then HLA, FLNA and MNS, once synteny rows exist; RHD and GSTT1 once a lit row's links draw in its colour.

The design is the converged strategy of 28 November (Fable; probes in `ada:~/work/walks8-gates/agents/converge/`). It is in git history: `git show ecae0d5:agent-docs/handoffs/2026-11-27-claims-and-page-truth.md`, under "Converged strategy".

- **Regions.** A site is defined by where walks leave and rejoin the reference.
  - Sites whose replaced intervals partly overlap without nesting "cross". A connected group of three or more crossing sites is a region, collapsed by default and openable.
  - Measured crossing pairs: chr7, CYP2D6, C4, chr15, CFHR and GSTM1 have 0; RHD 2 sites; KIR 6; LPA 19; AMY1 33–37; chr18 58–59; chr20 61–62.
  - A collapsed region shows each haplotype's own length between its outer ends. LPA gives a 5.5 kb ladder from 31 to 175 kb.
  - graph-fold needs crossing groups, with the read widened to a region's ends, and a count of walks not read across a region.
- **Site against bubble, studied 29 November: the region tier is not built as designed.** Tables and scripts are in `walks8-evidence/sessions-20261130/snarls-study/` (open `tables/groups.chromosome.tsv` first); working files are in `ada:~/work/walks8-gates/agents/snarls-study/`.
  - The criterion, fixed beforehand: each crossing-site group's reference hull equals one top-level snarl or chain from `vg snarls`. It fails. At the widest window the reader folds, 5 of 11 regions equal a top-level snarl, 1 only a nested snarl and 5 nothing. No hull equals a top-level chain, since each chromosome has one chain spanning it.
  - **The big tangles are top-level snarls:** LPA's 19 sites exactly, chr18's 133-site group (20,614,650–20,935,819) and chr20's 128-site group, on the same boundary nodes.
  - **The misses:**
    - 1–3 bp at KIR, chr20 and AMY1, where a hull's end node is the reference allele of a SNP and the snarl starts one node out;
    - sub-groups inside a larger snarl;
    - AMY1's pair, 32 kb off.
  - **A hull depends on the window, a snarl does not.** With the windows the design's counts came from, only LPA and the RHD pair match. Widening the read to a region's ends fixes chr18 and chr20 but not AMY1, where one haplotype's site appears only once the window reaches 103,556,262. chr20 cannot be read wider than about 280 kb.
  - **chr7:102.45 Mb is not a clean control.** The 100 kb window sits inside a 199 kb top-level snarl (102,489,626–102,688,330).
  - **`vg snarls` on a slice is unreliable for "top-level":** at chr7 and chr20 it rooted the slice off GRCh38. Use whole-chromosome runs.
  - **What the data suggests** (the study's inference, not decided): a region is a top-level snarl holding three or more crossing sites, taken from the graph. A reader cannot derive snarls from a window, so the writer would supply them. That is a format addition, and it goes through ADR 0011 and three fresh Fable reviews before anything is built; see `ideas/waiting-on-a-call/complete-adjacency-for-a-bubble-layer.md`.
- **Synteny is what a region opens.** It sits below the graph on copy-number pages and is never a page by itself.
  - Step 1 is built and unreleased: plugin branch `synteny-neighbours`, b45a94b0, in `~/src/jbpgv-synteny`, from 10.15.0. It is our own lane-pair aligner, with no gbz-base. AMY1 adjacent-pair coverage goes from 26–40% to 100%.
  - Pictures are in `walks8-evidence/sessions-20261128/synteny-step1/`.
  - Rebase it onto current plugin main (10.26.0 on 3 December).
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
- **Underbuilt:** the window dependence of open sites and of graph-fold `chain.ts:109-125`.
