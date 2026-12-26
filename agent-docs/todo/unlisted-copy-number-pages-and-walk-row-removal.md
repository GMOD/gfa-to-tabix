---
name: unlisted-copy-number-pages-and-walk-row-removal
description: Ten jb2hubs pangenome loci are unlisted (HLA, AMY1, LPA, SMN, KIR, MNS, NPHP1, FLNA, SRGAP2, DEFB); each comes back on a check that fails on a planted break, or is declined in writing. Walk rows go once the lanes fold has been shown as their replacement. What is left of the 3 December "train two" plan.
metadata:
  repo: jb2hubs, jbrowse-plugin-graphgenomeviewer, bandage-core, jbrowse-components
---

# Unlisted copy-number pages and walk-row removal

## What is true on 14 December

- Neighbour ribbons, each lane against the lane above, are the plugin's
  default since 11.0.0 (4b59cebb); the `synteny-neighbours` branch landed as
  44fe6f88, with no gbz-base in the walk path (9ce8decb, 4859a252)
- The jb2hubs page opens a lanes fold, one haplotype of each page row in a
  MultiWaySyntenyDisplay, labelled with the row's words and count
  (jb2hubs 1d0b89ce, 11 December). Page rows are the one grouping shown
  (memory `one-grouping-ruling`), so no row per graph-fold route is built
- There is no region tier: lanes open from the graph. The 3 December plan's
  A2 option (top-level snarls in a BED beside the walk file) is in
  `../ideas/waiting-on-a-call/complete-adjacency-for-a-bubble-layer.md`
- Ten loci are `unlisted: true` in jb2hubs
  `website/src/pangenome/pangenomeLoci.ts`

## Target picture (owner, 14 December)

At AMY1, and at copy-number loci generally, the best case is the figure in
the recent amylase diversity papers (Bolognini et al. 2024 Nature Fig. 2;
Yilmaz et al. 2024 Science): individual haplotype rows, each with its own
gene annotations drawn on it. That is the MultiWaySyntenyDisplay lanes fold,
and it is what this plan is for. It is the acceptance test for relisting
AMY1 and LPA. It is also what a window the page refuses to summarize should
lead to, in place of a blank box or a hairball graph.

The same night the page stopped drawing rows in refused windows, so the
lanes fold there cannot pick "one haplotype of each page row". It needs a
pick that makes no grouping: a fixed small set spread by length in the
window, or named assemblies. Beyond that, the gaps between today and the
target picture are the relisting items above for AMY1 and LPA, plus one bp
scale and gene names across a ribbon
(`ribbons-one-bp-scale-and-row-gene-names.md`).

Compared on 14 December with Yilmaz et al. 2024 Fig. 1B and Bolognini et
al. 2024 Fig. 2c (~/Documents/amylase2.pdf and amylase1.pdf, page 3):
- Both papers start every row at AMY2B, which our AMY1 window cuts off.
- Both label genes by family only (1, 2A, 2B, 2Ap), never AMY1A/B/C.
- Both draw genes and segments as arrows that show direction.
- Both colour whole repeat units, not only genes. Bolognini's colours come
  from principal bundles of a minigraph graph, which is a possible later
  layer for us, held to the gene annotation.
- Both group rows into curated named structures, which is a call we don't
  make.
An own-walks mock (rows from the walk file, CAT genes, one scale, no
ribbons) already reads like these figures; its first version is in the
page session's scratchpad, inv/complex/amy1-own-walks-MOCK.png.

Outside check, 14 December (Bolognini Table S3; evidence on ada in
~/work/walks8-gates/agents/complex-shots/spike/):
- CAT genes fail at amylase. They match 47 of 90 haplotypes: second and
  third AMY2B copies have no model, an AMY1 copy split by a ~5.75 kb gap
  becomes two models, and an AMY2A-like copy is named AMYP1.
- Genes called by aligning GRCh38 gene bodies to each haplotype's own
  sequence match 74 of 81, with the rule fixed in advance (≥95% coverage at
  ≥97% identity, one strand, gaps under 3 kb; AMY2A over AMYP1 only where
  AMY2A's whole body is called). Each of the 7 misses has a named cause:
  an extra contig, a cut gap, or a different assembly version.
- So copy-number rows need a per-haplotype gene-copy file built by
  alignment. CAT does not serve, and the walk format does not change.
- Walk shapes at AMY1: 438 of 462 are one piece; 17 are pieces of one
  contig with unwalked stretches between; 7 use more than one contig.
  Draw the gaps; never double-count the extra contigs.
- HG01175.1, HG02148.2 and HG02257.2: HMM-Flagger (HPRC release 2 QC)
  calls them clean, while Bolognini reassembled them as misassembled. Two
  sources disagree, so mark them, don't settle them. Flagger Err/Dup
  labels do cover three of the extra-contig cases.

## Relisting, page by page

Each check fails when a break is planted.

- **LPA:** waits on `ribbons-repeat-notice-silent-at-lpa.md`. Ribbons pair
  KIV-2 copies as the graph does, a quarter of joined bases on a different
  copy than minimap2 picks, and a typed LPA window opens those lanes today.
  A length ladder with counts is a count on a page: held to the VCF or not
  shown
- **AMY1:** the window covers the whole 176 kb snarl
  (chr1:103,556,262–103,732,641; today it starts inside it); adjacent rows'
  ribbons cover every shared node (`pairCoverage`); gene names per row
- **KIR:** the window widened to chr19:54,867,516 (today it ends inside the
  snarl); each row's genes equal that haplotype's CAT file; no paralog name
  we picked
- **RHD, GSTT1 inversion rows** (listed): a lit row lights no inversion link, `lit-inversion-rows-light-no-links.md`
- **FLNA:** waits on `jb2hubs-inversion-size-is-span.md`; rows already say
  "N kb inversion" without the owner's tick the plan asked for
- **HLA, MNS:** relisted or declined in writing; HLA re-measured, since it
  folds from runs since 6 December
- **SMN, NPHP1, SRGAP2, DEFB:** the reason each is unlisted is a comment in
  `pangenomeLoci.ts`; each comes back on the same rule
- **CYP2D6:** two insertions 1 bp apart read as one; the join question is in
  `graph-walks-call-rules.md`

## Gene names in segmental duplications

- Lanes draw each haplotype's CAT genes through `laneGeneTracks`, matched by
  assembly with no trust check. The walk-cut pick in `buildHprcGenes.sh`
  never changed an AMY or KIR name (HG00232.1, HG00097.1 against raw CAT),
  so AMYP1 ribboned to AMY2A is CAT's naming meeting the ribbon pairing
- Decided 14 December by one Fable review, against the owner's 4 December
  steer that the file's own names or no name lead: genes keep the
  annotation's own name with its source stated; where CAT stacks two
  differently named coding genes on the same exons, both models are drawn
  with no name. The walk-cut pick (`placedHere`, `better` in jb2hubs
  `pangenomeGeneModels.ts`, `--walks` in `generatePangenomeGeneModels.ts`)
  goes. It drops 3 to 46 models per haplotype today: GSTM1 on GSTM2, IG V
  segments, OR4F, GAGE, POTE, pseudoautosomal genes
- Replaced for four genes on 25 December, after three reviews: SMN, C4, RHD and
  RHCE are named from the haplotype's own sequence, and take the family's name
  where it does not settle (jb2hubs `pangenomeGeneNames.ts`, held by
  `checkHprcGeneNames.py`). CAT's name was wrong on 135 of 2,598 of them. A
  family joins only on a published definition that reads the name from stated
  bases; every other gene keeps the annotation's name
- Visible at the listed GSTM1 page (an unnamed model where "GSTM2" is drawn
  on a lane lacking GSTM1): a before/after there first, then the gene
  rebuild
- Still missing: a per-haplotype `departureBases` stamp at config build and
  a gate that a reference exon's nodes, followed along a row's walk, land in
  that row's model of the gene
- `generatePangenomeLocusGenes.ts` names HLA-DRB copies by the best minimap2
  match of four candidates, replacing CAT's model: HLA is not relisted with
  that name unreviewed

## Walk rows

- Still in the plugin README, `docs/layouts.md`, `docs/haplotypes.md` and
  `rows.show`, and in bandage-core's layout
- Removed once the owner has seen the lanes fold as their replacement
  (memory `no-walk-lanes`)
- Until then they get fixes and nothing new. So the strip of rows in a hosted
  view, bandage-core 9fb63a97 on the branch `host-rows`, is not landed

## Owned elsewhere

- One bp scale across rows and gene names across a ribbon:
  `ribbons-one-bp-scale-and-row-gene-names.md`
- Lane header chips and fit at inversions:
  `lanes-headers-and-fit-at-inversions.md`
- The 3 December plan page: https://claude.ai/artifact/4jkjFoeJH1sf21XLbsKUSZ;
  the old plan text is in git history under this file's earlier name,
  `train-two-regions-and-synteny.md`
