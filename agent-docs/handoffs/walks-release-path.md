---
name: walks-release-path
description: Start here. 12-20 - the round and plugin 13.7.0 are released; the heading-only pages are not, their claims gate is red; chr7:13.5's insertion draws along the reference in core 32.1.0; next is gene-label ranking and frequency-aware folding, each shown as rendered pairs.
metadata:
  repo: graph-fold, bandage-core, gfa-tabix, gfa-to-tabix, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Release path (12-20 evening)

## Where things stand

The owner judges by what a first-time user sees. Owner pages:
- stock-take, 26 screenshots of plugin 13.5.0: claude.ai artifact `4WZ9YvHSrbsZ14Z2uyjaMv`
- results, rendered pairs only: `UuG98FyMw3sK7Eq1tTJvUK`

Owner rules this round: pictures, not tick boxes; a pair has BEFORE and AFTER written large on the images, one above the other, cropped to what changed; anything without a rendered AFTER says "no picture yet" and asks nothing. The owner hands routine calls over ("do whatever you think is best").

Screenshot harness: `ada:~/claude-scratch/stocktake-1220/`. `shoot.mjs urls.tsv outdir N` shoots the hosted build; `shoot-cand.mjs … <checkout> <dist>` swaps in a local plugin. `all-urls.tsv` comes from jb2hubs' own `graphRegionUrl`. `shots2/` is 13.5.0; `shots-137/` is 13.7.0, missing actb-50kb, dlp12-50kb and rac-50kb.

## Released 12-20

graph-fold 4.4.0, reader 14.4.0, gfa-to-tabix 6.3.1, core 32.1.0 (on graph-fold 4.5.0, which another session released), plugin 13.6.0, then plugin 13.7.0:
- gene-name thinning;
- the relative coarse-tier url fix, which makes the E. coli tutorial tracks draw;
- gene labels are names alone (no "(partly in view)").

jbrowse.org's `/latest/` plugin updates from jbrowse-plugin-list's nightly deploy (00:00 UTC), not at publish. Tell the video-tours session step 1 is on npm.

The claims gate in gfa-to-tabix was fixed along the way:
- `hubs-stack.sh` installs hubtools;
- `gene-coverage` reads bare names;
- the turn key row is listed;
- `genelength` is planted only on cores that print the suffix.

## Owed, in order

1. **chr7:13.5, a false picture in core 32.1.0.** HG03017#2's 62.8 kb insertion, which the graph leaves out, now draws with its thread straight over the spot: the thread fold joins records across the gap (dbbf8618, kept by 802b719a). In 32.0.0 the records stayed apart. jb2hubs' change gate shows it (`--windows chr7-13.5`). The real fix is the held not-in-graph hollow node; failing that, don't join where the gap is the haplotype's own insertion. Get a rendered BEFORE/AFTER first.
2. **Heading-only pages** (jb2hubs `graph-whole`, on the packages the live site uses). The change gate passes, with all 29 planted faults caught after this session's fix: any other spanning count now fails. Lint and 1,084 site tests pass. The site's claims gate on staging is red on 51 claims: complex, rows-shown, note-words, row-members and graph-refused, over hprc, dog, fly, rice and arabidopsis (`ada:~/claude-scratch/deploy-1220/staging.log`). The rows and notes come from the branch's two page rules, 9bdc6d13 (edge rows) and 26623ec5 (opening a graph). Judge each red: page wrong, or gate model stale. jb2hubs main was returned to its last deployable tree (2df41c014588), and the work lives on the branch. Then deploy through `pnpm run deploy:staging` and `pnpm run deploy` on ada, and add the ACTB pair (BEFORE in `deploy-1220/actb-before`).
3. **Gene-label ranking:** core 32.3.0 and the next plugin, on core 32.2.0 and plugin 13.8.0 (the unification session's event hover, released 12-20; a fold's deletion skip now hovers under the default `nodes`). A spec slot `labels.genes: Shown & { spacingPx?, by?: 'length' | <annotation field> }` beside `labels.loops`, and core's label layout replaces the plugin's blank-name copies. The asked-for gene must keep its name: 13.7.0 drops ACTB's at 1 Mb. Show as rendered pairs: ACTB at 1 and 10 Mb, desert at 1 Mb.
4. **Flat line.** The region fold is dropped (plan, if ever wanted: `ada:~/claude-scratch/regionfold-plan/plan.md`). The fold goes by length alone; at the 50 kb desert, a 212 bp deletion in 33% of haplotypes vanishes. Measure keeping alleles by how many haplotypes carry them, drawn at a minimum size (compare 5cd39d36). Owner sees it only as AFTERs rendered at the desert 50 kb and chr15 10 Mb.
5. The chr13 "146 kb" length label lost by 2 px (RUNS_ON_PX), a follow-up from the go/no-go review.

## Held

`not-in-graph` (core) and `split-stretches` (graph-fold) wait for graph-fold 5.0.0. Item 1 may pull the hollow node forward. See this file's git history for their steps.
