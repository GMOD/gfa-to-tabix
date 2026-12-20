---
name: walks-release-path
description: Start here. 12-20 session 2 - stock-take screenshots taken, the review said GO and the round is releasing in order, gene thinning and the E. coli fix ship as plugin 13.7.0, the region fold is dropped, heading-only pages deploy after their gate.
metadata:
  repo: graph-fold, bandage-core, gfa-tabix, gfa-to-tabix, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Release path (12-20, second session)

## Where things stand

The owner judges by what a first-time user sees. Work only on what changes the stock-take pictures. Owner pages:
- stock-take, 26 screenshots of the released viewer: claude.ai artifact `4WZ9YvHSrbsZ14Z2uyjaMv`
- results: `UuG98FyMw3sK7Eq1tTJvUK`

Stock-take verdict, released plugin 13.5.0:
- HPRC: 6 of 15 panels good, 6 a flat line, 3 swamped by gene names.
- E. coli pggb: 11 of 11 show "index … not found (HTTP 404)".

The shots are taken from jb2hubs' own `graphRegionUrl`: `ada:~/claude-scratch/stocktake-1220/` (`shoot.mjs urls.tsv outdir N`; `shoot-cand.mjs … <checkout> <dist>` swaps in a local plugin build). Retake them at the start of every session.

## Step 1: the round (review said GO, 12-20)

Fable go/no-go: no false picture at the tips. All three changes left unexplained on 12-19 are understood:
- **chr10 "4 Mb":** three reference pieces merge into one node, and the label is its true length.
- **chr1 213 → 557:** 344 fold-hidden sites on drawn reference plus 213 collapsed, checked exactly.
- **chr13 "146 kb":** the RUNS_ON_PX label rule misses by about 2 px. Nothing is false, but the size is no longer written: a follow-up.

The retaken pictures of core's last join change are in `ada:~/claude-scratch/gonogo-review-1220/joins-after/`; the old `cmp/join-*` predate it. Checks at the tips: `ada:~/claude-scratch/gonogo-1220/logs/`.

Release order and state:
1. graph-fold 4.4.0: on npm.
2. reader 14.4.0 (`~/src/graph-walks` main = coarse-cut-2): `pnpm version minor`, its claims gate running.
3. gfa-to-tabix 6.3.1: `fold-stranded` rebased onto main; the version bump is committed on local main, with the behind.tsv row moved. Push after the reader's tag; pushing Cargo.toml releases.
4. core 32.1.0 from `walker-credit`, with a docs rewrap and, at the owner's 12-20 ask, gene labels as names alone (no "(partly in view)"; the hover keeps the amount). The plugin branch carries the matching test. Before tagging:
   - `^4.4.0` and `^14.4.0` (package.json lines 63 and 60), lockfile, age-guard entries;
   - `.github/actions/gfa-to-tabix/action.yml` VERSION and SHA256 to the 6.3.1 musl tarball, once its assets exist;
   - core's CI runs plugin main's suite. Its "anchored cut equals the cut worked out from the whole graph" test expects the old reader (659a574 drops alleles outside the window). If it is red, push the plugin branch with reader ^14.4.0 as `core-next`, which that job tests in place of main.
5. plugin 13.6.0 (`coarse-cut-2`): ranges `^14.4.0` and `^32.1.0`, lockfile, age guard, suite. Publishing changes every hosted page at once (configs load `/latest/`): tell the owner.

Then tell the video-tours session that step 1 is on npm.

## Step 2: plugin 13.7.0, right after 13.6.0 (owner's yes, 12-20)

- `gene-thin`: from 500 bp/px, one gene name per 120 px column, the longest. Exons stay drawn; hover adds "(k not named at this zoom)". ACTB at 10 Mb goes from 45 names to 10. It gives core a blank-named copy of a gene to suppress its name; a core option would be cleaner, later.
- `relative-tier`: shorthand locations keep the config's `baseUri` across a snapshot rebuild, so the E. coli tutorial tracks draw. The test fails without the fix.
- Both are on coarse-cut-2: rebase onto 13.6.0 and run the suite once. Bundles and shots are in `ada:~/claude-scratch/gene-thin/` and `stocktake-1220/{gt,rt}-*`.
- Next after 13.7.0 (core 32.2.0, plugin 13.8.0; owner open to it 12-20): a spec slot `labels.genes: Shown & { spacingPx?, by?: 'length' | <annotation field> }` beside `labels.loops`, so core's label layout thins names and the plugin's blank-name copies go. `by` lets MANE or biotype win over long lncRNAs (the desert names LINC02228). Default = 13.7.0's behaviour. Show as rendered pairs: ACTB 10 Mb, desert 1 Mb.
- Do not edit the hosted E. coli config: it lives on jbrowse.org's main build, and 13.7.0 fixes it through `/latest/`.

## Step 3: heading-only pages (jb2hubs `graph-whole`)

The triage mirror (`ada:~/claude-scratch/graph-whole-2/tools/triage*.mjs`, results in `triage/`) shows, before → after:
- typed genes with a graph: 2 → 7 of 10;
- seeded 40 kb windows with a graph: 5 → 55 of 60.

Of the rest:
- CFTR and LPA are wide windows;
- r27 (chr13:11.6 Mb) and r29 (chr14:5.5 Mb) are acrocentric short arms where no haplotype aligns: check what the page says there;
- AMY1A says it is too tangled.

Owed, after the round lands:
- adopt the releases;
- screenshots of the page on the new packages;
- the change gate in baseline mode, once, with one planted fault that must fail;
- the site's tests;
- add `left out of graph` and "N off GRCh38's path, M of it left out of graph" to gfa-to-tabix's claims `templates.tsv`;
- one deploy (`deploy.sh` unmodified, from ada).

No yes needed first. After the deploy, add the ACTB pair to the results page (`UuG98FyMw3sK7Eq1tTJvUK`).

## The flat line: next idea, not planned

The region fold is dropped. Its plan, if it is ever wanted: `ada:~/claude-scratch/regionfold-plan/plan.md`. It adds one bubble at chr15:20.10 at 5 Mb and misses the cause.

The fold goes by length alone. At the 50 kb desert the graph is flat, while vcfwave shows a 212 bp deletion in 33% of haplotypes. Next, measure keeping alleles by how many haplotypes carry them, drawn at a minimum size (compare 5cd39d36). It goes to the owner only with AFTERs rendered at the desert 50 kb and chr15 10 Mb views.

## Held

`not-in-graph` (core) and `split-stretches` (graph-fold) wait for graph-fold 5.0.0 and the feature freeze. See git history of this file for their steps.
