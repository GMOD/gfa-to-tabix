---
name: train-two-regions-and-synteny
description: Train two, planned 3 December and not started: synteny rows replace walk rows, regions wait on an A2-or-C call (top-level snarls beside the walk file through ADR 0011, or no region tier), and AMY1, LPA, KIR and the other pages come back on stated checks
metadata:
  repo: graph-fold, bandage-core, jbrowse-plugin-graphgenomeviewer, jb2hubs, jbrowse-components
---

# Train two: regions, synteny and pages on sites

## The plan (3 December)

Drafted by a Fable planner on 3 December; the page for the owner is https://claude.ai/artifact/4jkjFoeJH1sf21XLbsKUSZ and the probes are in `ada:~/work/walks8-gates/agents/train2-plan/`. Not started: the owner wants the plan clear, not work begun. Everything below "Background" is the older detail it rests on.

### Calls still the owner's

Owner's steer, 4 December, on all three: he decides them from pictures in an artifact, not from prose, and "i dont like to be a 'variant caller' that makes certain determinations about terminology too much in our own app if possible". So the page puts each option side by side as a capture, and the options that state the file's own names with their source, or no name, lead; ours (a picked paralog, "inversion") need the strongest case.

- **Regions: A2 or C.** A2 takes top-level snarls from whole-chromosome `vg snarls` into a tabix BED beside the walk file, by extending gfa-to-tabix's `bubbles` command (300–900 rows per chromosome at ≥ 1 kb). It goes through ADR 0011 and three fresh Fable reviews before anything is built. C drops the region tier, and synteny opens from the graph directly. Recommended: A2, with C as the fallback.
- **Gene names in segmental duplications** (AMY1, KIR): the annotation's name with its source in the key, a family name, or a glyph with no name.
- **"Inversion" wording on FLNA rows:** used only where the walk steps the same reference nodes reversed with 0 bp net, and only with the owner's tick.

### End state

- **LPA:** one collapsed region mark over KIV-2, giving each haplotype's own length across it (31–175 kb in 5.5 kb steps) with counts. Opened, it shows synteny rows below: one per route with its count, on one bp scale, each with its own LPA exons.
- **AMY1:** the same over the whole 176 kb snarl (chr1:103,556,262–103,732,641). Ribbons cross where a copy is reversed; each row has its own amylase genes.
- **KIR:** the same over chr19:54,755,087–54,867,516; each row shows that haplotype's own KIR genes, with no event words.
- **Gone:** walk rows, lane chips, event names on the graph (memories `no-walk-lanes`, `graph-not-linearized`).

### Synteny rows, step by step

| Step | Repo | Size |
|---|---|---|
| Rebase `synteny-neighbours` (b45a94b0, from 10.15.0) onto current main; conflicts only on the adapter rename and the deleted `gbzParity.test.ts`; rerun `pairCoverage` with its planted breaks | plugin | small |
| Lane chips off for walk-fed lanes, as a named setting in `laneHeaderRows` | jbrowse-components | small |
| Key line: a ribbon joins sequence on the same graph node in both rows. Not "no ribbon means no shared node": each pass pairs once, so an extra copy has no ribbon (handoff, 6 December) | jbrowse-components | small |
| One bp scale across rows (today squeezed 1.5–3×), shown to the owner as a pan video | jbrowse-components `laneStack.ts` | medium |
| One row per fold route, most-carried first, with its count; the label claims same breakpoints and length, not same sequence | graph-fold, plugin, jb2hubs | medium |
| Declined 6 December: paler secondary ribbons. `pairing` is removed, and no class of ribbon is drawn fainter (handoff, 6 December) | plugin | done |
| Gene models per row made trustworthy (below) | jb2hubs, plugin | medium |
| "Open as synteny rows" from the graph, not waiting on regions | plugin `launchFromGraph` | medium |
| `LANE_HEIGHT_PX` 40 to about 110; rename the track, since "vs GRCh38" is false with neighbour ribbons | jb2hubs, hosted config | small |
| Remove walk rows and their docs, after the owner has seen the replacement | bandage-core, plugin, jb2hubs | medium |

**Gene models per row.** The source is the hosted per-haplotype CAT tracks (464 assemblies), matched through `laneGeneTracks`. That needs no format change and no new reader. What has to happen first:
- graph-walks' `departureBases` trust check, stamped per haplotype at config build; no stamp, no gene track on that lane.
- A gate: a reference exon's nodes, followed along a row's walk, land inside that row's model of the same gene.
- `buildHprcGenes.sh` picks between stacked paralogs by cutting the walk file, which is our inference shown as a name. The segdup naming call above replaces it.

### Regions (the A2 option, if chosen)

- **Criteria, fixed first:**
  - nothing drawn is false or changes with the window;
  - it uses the field's concept;
  - it survives into a later bubble hierarchy;
  - the mechanism is earned by numbers;
  - the cited hosted walk file stays byte for byte;
  - query time holds.
- **The reader keeps "three or more crossing sites";** the file states only intervals and two boundary node ids. The pairing check is that the boundary nodes sit at those positions in the loaded cut, or there is no region.
- **Holes the ADR must settle:**
  - a view wholly inside a snarl (the 2.2 Mb chr19 and 5.7 Mb chr1 ones);
  - a region wider than any readable window (chr20 tops out near 280 kb), whose lengths must come from the boundary tiles alone;
  - "top-level" depending on vg's rooting, with pggb untested.
- **The deconstruct-based bubble file can't stand in:** at AMY1 it gives 103,620,901–103,732,636, not the snarl.

### When each page comes back

Each test is a check that fails when a break is planted.

- **LPA:** the row ladder equals each haplotype's length between the snarl ends computed from the GFA, and the counts sum to the haplotypes read.
- **AMY1:** the window covers the whole snarl (today it starts inside it); each adjacent pair's ribbons cover every shared node (`pairCoverage`); the gene gate is green.
- **KIR:** the window is widened to 54,867,516 (today it ends inside the snarl); each row's genes equal that haplotype's CAT file; no forbidden names.
- **CYP2D6:** the row reads two insertions (12.2 kb and 1.56 kb) and lights two sites. graph-walks joins departures under 50 bp apart by design (`structural-forms.md`, "Join"), so the fix is rows on sites, not the join. The page is still listed.
- **RHD, GSTT1:** clicking the row changes its links' pixels, in its colour.
- **FLNA:** rows show the block as a crossed ribbon, plus the wording tick above.
- **HLA:** back only if synteny rows draw within budget (1.19 million placeholders in 90 kb today); otherwise declined in writing.
- **MNS:** declined unless its window folds.

### Order

- The synteny rebase and the small blockers.
- The one-scale prototype and its video.
- The gene trust stamp and exon gate.
- Open synteny rows from the graph.
- The owner's BEFORE/AFTER page.
- Releases: jbrowse-components, then plugin, then the hosted config.
- AMY1, LPA and KIR pages, with synteny under the open graph.
- In parallel: the region decision, then ADR 0011 and its reviews; CYP2D6 rows on sites and lit-row links (bandage-core, jb2hubs).
- If A2 passes: writer, hosted BED, graph-fold and bandage-core region mark, a second BEFORE/AFTER, pages reshot.
- Walk rows removed.

**Done** means:
- every page test above fails on a planted break;
- no gbz-base in the walk path (plugin main's `src/GfaWalksSyntenyAdapter/` imports none since 4859a252);
- every visible change shown in a running JBrowse first;
- HLA and MNS back or declined in writing;
- walk rows gone.

### Risks and their cheapest probes

- **CAT against walk coordinates:** run `sameBases` on one exon per demo haplotype at the three loci.
- **Snarl holes:** list the top-level snarls over each page window, and count those over 500 kb genome-wide (`train2-plan/spans.mjs`).
- **Lengths from boundary tiles:** read LPA's two boundary tiles only and compare with the full-window ladder.
- **vg rooting and version:** run `vg snarls` twice, on two versions, on chr18 and diff.
- **One scale with a 175 kb row beside a 31 kb reference:** the prototype video.
- **Route-count wording:** count AMY1 groups that differ in sequence.
- **A second source read at view time** (memory `cross-track-interactions`): one Fable review of the adapter-slot design before wiring.

## Background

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
