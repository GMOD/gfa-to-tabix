---
name: walks-release-path
description: Start here. 12-20 stock-take: the zoomed-out view draws a flat line by design, genes swamp wide views, most pages are blank. Look at what users see first; fix those three; ship the built round with one review. Branch tips, steps, what was dropped.
metadata:
  repo: graph-fold, bandage-core, gfa-tabix, gfa-to-tabix, jbrowse-plugin-graphgenomeviewer, jb2hubs
---

# Release path (12-20 stock-take)

## Take stock first

The owner, 12-20: "we keep doing tons of work only for it to come up with subpar results". In a month the repo gained 773 commits, mostly handoffs. Five repos carry unreleased branches that depend on each other. A user still sees three problems:

1. **Zoomed out, the graph is a flat line.** This comes from the design, not a bug. The coarse fold judges each allele alone against a threshold that grows with the zoom (42.7 kb at 5 Mb). Most variation is small, so nearly all of it folds away. A hotspot with 23 haplotypes and 59-282 kb of insertions (chr15:20.10 and 20.34 Mb) draws as plain reference. By `correctness-over-coverage`, a flat line there tells the reader "no variation", and that is false. The owner finds it "frequently unexpected".
2. **Too many genes on wide views.** Gene pins (plugin `src/GraphGenomeView/genes/`, core `genes/genePins`) have no density cap, so a multi-megabase view is swamped. The owner suggests downsampling.
3. **Most jb2hubs pages show only a heading** (step 2 below).

The rules for this session:
- Open with a picture of what users see today. Before any code, take screenshots of the *released* viewer: jb2hubs HPRC plus one pggb hub, 5 loci (ACTB, chr15:20.1 Mb, a chr1 locus, a chrY locus and one gene desert), at 50 kb, 1 Mb and 10 Mb. Put them on one artifact page. Judge every later change by that page.
- Work only on the three problems above, plus finishing step 1. Anything else waits for outside users.
- One review per release, and no new gates. Keep the handoff under 100 lines.

### Fixing the flat line (the plan to bring to the owner)

My recommendation: fold by region, not by allele. On the coarse tier, merge neighbouring bubbles that are each under the threshold into one bubble. It spans their reference extent, and its drawn length is the largest total extra sequence any one haplotype carries through it. The picture stays a graph and stays true to the file: a hotspot shows as one fat bubble, and a quiet region stays a line. Hover gives the count of folded alleles and haplotypes. This is a new mark and a graph-fold change, so a Fable plan comes first. The plan names the fold's output shape, a pinned test at chr15:20.10 Mb, and a BEFORE/AFTER at 5 and 20 Mb. The owner approves it on one page before anything is built. The fallback is a "zoom in to see variation" message. Never draw a flat line where the file has variation.

### Gene downsampling

This is a plugin-only patch. On wide views, draw at most one gene label per ~N px, chosen by gene length (or MANE/protein-coding where the track says so), and give the count of the rest in hover. Show BEFORE/AFTER on the stock-take page first. It can ship on its own with step 1's plugin release or after it.

## Context (12-19 late, course-corrected)

An independent Opus check found most in-flight work invisible to users. Meanwhile most loci on jb2hubs' HPRC page show only a heading: typed ACTB shows its heading, "Open in JBrowse", and the Files and Method folds. The owner: "lets course correct. you can do whatever is needed". The calls that followed are in the memory note `course-correction-1219`:
- the viewer is true to the graph file, not to the assemblies;
- ship this round;
- then fix the heading-only pages;
- then freeze features and let outside users set the next list.

`overview-tier-plugin.md` and `graph-draws-every-change.md` hold older detail. Where they disagree with this file, this file wins.

Run everything on ada. Laptop-only branches reach it as thin bundles (`<base>..<branch>`). A whole jb2hubs bundle is 2.2 GB.

## Branch tips

All are laptop worktrees at `<repo>/.claude/worktrees/<branch>`, none pushed unless marked.

| Repo | Branch | Tip | State |
|---|---|---|---|
| graph-fold | `walker-credit-2` | 746f89f | 4.4.0 |
| @gmod/gfa-tabix (`~/src/graph-walks`) | `coarse-cut-2` | 5aa3a6a | 14.4.0 |
| gfa-to-tabix | `fold-stranded` | f32303f | the port: core's parity test passes against it and fails without it |
| bandage-core | `walker-credit` | 802b719a | 32.1.0; suite green against graph-fold 746f89f packed |
| plugin | `coarse-cut-2` | fb1ecfbc | 13.6.0; owes ranges, lockfile, age guard |
| jb2hubs | `change-gate` | d767e14c34a8 | gate fixes; list is 214 lines in 54 windows |
| jb2hubs | `graph-whole` | 26623ec5c230 | on `change-gate`: drawn-margin rows, baseline gate, heading-only fix; not measured or gated |
| bandage-core | `not-in-graph` | 29608dbc | step 3; needs graph-fold 5.0.0 |
| graph-fold | `split-stretches` | 358e34a | goes into 5.0.0 |

## Step 1: release the built round

1. **Allele check: done** (`ada:~/claude-scratch/lossy-check-1219/`). At chr15:18.6-23.6 Mb (coarse) the branch stops drawing 89 off-reference nodes. Each haplotype's own run among them is under the 42,735 bp fold; the largest is 37,663 bp. The one run over it, s384670 at 47 kb, is still drawn. So the fold follows its rule. But the 89 sit in 11 groups, and six of those, 59-282 kb of sequence across up to 23 contigs, hang off 20.10 and 20.34 Mb and now draw nothing or almost nothing. That is a hotspot of many small alleles which the per-allele fold hides at this zoom, as it hides every other hotspot. The released build showed this one only by accident, as misplaced fragments. The owner asked whether the removal is lossy: by the rule no, by the picture yes for hotspots. It belongs with the zoomed-out question below.
2. **One go/no-go review of all five branches.** It was stopped mid-run on 12-19; rerun it. The retake pairs in `beforeafter-1219b/cmp/` predate 802b719a. Three changes there are unexplained:
   - `cand-chr10-38mb` gains a "4 Mb" label;
   - `fine-chr1-2.7mb`'s hidden count goes from 213 to 557;
   - `cand-chr13-111mb` loses its "146 kb" label.
3. **Owner page:** claude.ai artifact `MagPyTipN5mEJJAC1v4Kud` (the chr15 pair).
4. **Release in this order:**
   - graph-fold 4.4.0;
   - reader 14.4.0;
   - gfa-to-tabix with the port;
   - core's `.github/actions/gfa-to-tabix` pin moved to that release;
   - core 32.1.0 (`^4.4.0`, `^14.4.0`); its `preversion` runs the claims gate on ada from the laptop;
   - plugin 13.6.0.

   No hosted tier rebuild.

**The flat line is answered above.** Step 1 still ships: it replaces misplaced fragments and a swap drawn as a deletion, both false pictures, with a correct but empty one. The region fold fixes the emptiness next.

## Step 2: heading-only pages draw a graph (jb2hubs `graph-whole`)

The cause: a window with no change at the rows' floor has no panel, so nothing opens the graph. 26623ec5c230 draws one there.

Still owed:
- a before/after measure: 10 typed genes, and 60 seeded 40 kb windows, of which 50 were blank before;
- the gate in baseline mode, with one planted new fault that must fail;
- the website's tests;
- adopting step 1's releases;
- the owner's BEFORE/AFTER;
- one deploy (`deploy.sh` unmodified, from ada).

Before the deploy, add `left out of graph` and "N off GRCh38's path, M of it left out of graph" to gfa-to-tabix's claims `templates.tsv`.

## Step 3: `not-in-graph`, only if the owner wants it under the freeze

The hold lifts, since the viewer is true to the graph file, and the end-on-reference rule is dropped.

It needs graph-fold 5.0.0:
- replay `ada:~/claude-scratch/oe-trial/graph-fold` branch `t2` onto v4.4.0 with `bin/regolden.sh`;
- add `split-stretches`;
- split each open end past the window into a held node and a left-out node, in `openEnd`, `cluster.ts`, `walk-branches.ts` and `outside-runs.ts`. Without this split, an open node draws solid where most of it is left out.

Then rebase onto v32.1.0. Drop 802b719a's join narrowing there, since this branch draws the gap as a hollow node. Leave the 6 px node floor (5cd39d36) out.

## Dropped

- the end-on-reference validation;
- a coarse-tier count format change;
- the hosted tier rebuild;
- further widening of the gate.

## Waiting on this path

Tell the video-tours session when step 1 is on npm.
