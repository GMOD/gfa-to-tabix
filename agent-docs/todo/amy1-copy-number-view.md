---
name: amy1-copy-number-view
description: Build the amylase showcase as one row per haplotype with genes placed by alignment, for AMY1 only. Evidence of 14 December is in: genes by alignment match Bolognini et al. 2024 Table S3 for 74 of 81 shared haplotypes, where the hosted CAT gene files matched 47 of 90. The 17 split walks are settled (16 December: own runs trimmed by the read plus Minigraph-Cactus clips, rows drawn from whole contig stretches with N runs as gaps); the gene-copy script is on jb2hubs main; ribbons and display are next; nothing ships unseen.
metadata:
  repo: jb2hubs, jbrowse-components, gfa-to-tabix
---

# The AMY1 copy-number view

The target picture is in
`unlisted-copy-number-pages-and-walk-row-removal.md` ("Target picture"):
Yilmaz et al. 2024 Science Fig. 1B and Bolognini et al. 2024 Nature Fig. 2c.
Evidence, mocks and scripts: `~/src/walks8-evidence/amy1-copy-number-20261214/`
(`amy1spike/amy1-aligned-MOCK.png` is the picture shown to the owner;
artifact GT4PgJNDZU2vLqvFSaqUfg) and, on ada,
`~/work/walks8-gates/agents/complex-shots/spike/` (`align/align.py`,
`probes/`, the Bolognini supplement in `~/work/amylase-supp/`).

## What is true

- The page's graph cannot draw this window: 144 nodes after folding against
  a drawing limit of 100, and unreadable drawn past it, in either layout
- Window `chr1:103,550,001-103,800,000` holds every change of 1 kb or more
  (between 103,611,082 and 103,798,541) and starts in single-copy RNPC3
  ahead of AMY2B; the page's `amy1` window cuts AMY2B off
- The hosted CAT gene files cannot carry gene families or counts here: they
  hold no model at extra AMY2B copies (7 haplotypes), split one AMY1 copy
  into two models of about 974 and 1,806 bp with a 5.75 kb gap (21 pairs),
  and name a full-length AMY2A-like copy AMYP1 (18 haplotypes)
- Genes by alignment, with the rule fixed before any haplotype was read: a
  GRCh38 gene body is a copy where its alignments on one strand, gaps under
  3 kb, cover at least 95% of it at 97% identity or more; where AMYP1's body
  is called, the copy is AMY2A if AMY2A's whole body including its 5' 2.1 kb
  is also called there, otherwise AMYP1; other overlapping calls go to the
  higher identity. On GRCh38 itself it gives 1 AMY2B, 1 AMY2A, 3 AMY1,
  1 AMYP1
- Against Bolognini Table S3 (copy counts per haplotype; its AMY2Ap read as
  AMYP1, an assumption): 74 of 81 shared haplotypes match. The 7 misses:
  HG005.2 and HG02055.2 (an extra contig overlapping on GRCh38 doubles
  copies), HG01243.1 and HG02071.1 (a stretch the walk leaves out),
  HG00733.1 and HG02109.2 (different assembly versions), HG02723.2
  (unexplained). Gene order was not compared
- Every Table S3 row is another assembly of its haplotype than the one the
  walks carry: HPRC release 1 accessions (`JAH…01…`) or the paper's own
  Verkko and `AV_` assemblies, never the release 2 contigs of HPRC v2.1. So
  the comparison checks counts across assemblies of one haplotype, and a
  miss may be a real difference between them
- The paper's `AV_` rows are its own Verkko reassemblies of HG00673,
  HG01106, HG01361, HG01175, HG02148 and HG02257. For HG01175.1, HG02148.2
  and HG02257.2 the paper has GRCh38's length and 3 AMY1; HPRC v2.1 has 311
  to 478 kb more and 11, 8 and 11. HPRC release 2's HMM-Flagger labels those
  stretches `Hap` throughout. Two outside sources disagree
- Of 462 walks: 438 are one piece of one contig; 17 are several pieces of
  one contig, leaving out 11 to 287 kb (9 of them about 49.05 kb each); 7
  span more than one contig, five overlapping on GRCh38. HMM-Flagger labels
  the extra contigs of HG02922.1 `Err`, NA19909.1 `Dup` and `Err`, and
  HG02055.2 partly `Dup`
- HG002's contigs are named `chr1` with no accession, so its sequence was
  not fetched
- The walk tables already give each walk's contig, its contig span and its
  reference steps. No walk-file or index format change is needed

## Gates, in order

- The gene-copy script, done 17 December on jb2hubs main (40d1286 to
  be826bb): `website/src/pangenome/build/generatePangenomeAmy1Copies.ts`,
  rules in `pangenomeAmy1Copies.ts`, data and expectations in
  `website/pangenome-config/amy1/`. Two Fable reviews; the first sent it
  back, the second passed the fixes. What it settled:
  - 462 haplotypes, HG002 included (sequence by range from HPRC's
    bgzipped assemblies, not NCBI); every copy of the spike's comes back
  - An AMYP1 call stands only where the 2,127 bp of AMY2A's 5' part could
    be seen; HG02055#2's last copy, an AMY2A cut by its contig's end, is
    withheld. Copies cut by an end or a run of N carry `cut` in the BED
    (HG02071#1 and HG04199#1, one AMY1 each)
  - Seven haplotypes span several contigs (HG005#2, HG01784#1, HG01975#2,
    HG02055#2, HG02922#1, HG03942#1, NA19909#1), several overlapping each
    other: they get no total anywhere, each contig drawn on its own
  - Table S3: 75 of 79 compared rows match; S3's own release 1 intervals
    give S3's counts for HG00733#1, HG02109#2 and HG02723#2
  - The standing check is a committed snapshot of every stretch and copy;
    S3 is a validation report with its own expectation. A homology guard
    fails the build where a stretch holds over 1 kb not aligning to the
    locus; a foreign repeat of 1.5 to 3 kb can pass it (none is near on
    this data, at most 23 bases unaligned)
- The 17 split walks, settled 16 December (evidence and scripts in
  `split-walks-20261216/` of the evidence folder; one Opus review, whose
  catch of the N runs is below):
  - Each left-out stretch is two things. First, the walk's own run after
    its last GRCh38 step, which a contained `getGraphForRange` keeps only
    as far as its `context` (0 in the spike's read, 1,000 bp on the page):
    the file holds it, and with context 1,000,000 it comes back. Second, a
    stretch Minigraph-Cactus clipped from the graph: all 18 gaps left at
    that context are exactly intervals of HPRC's per-sample clip BEDs
    (`hprc-v2.1-mc-grch38.missing.tar.gz`), and the GBZ's path fragments
    break at the same places
  - The repeated 49.05 kb is about 29.9 kb of own run holding a
    reverse-strand AMY1 and a 19.16 kb clip holding a reverse-strand AMYP1.
    Not an extra AMY2B segment
  - 13 clips are plain sequence. 5 hold assembly gaps of N: HG04199.1
    (248 of 249 kb), HG02071.1 (102 of 127 kb), NA20809.1 (all 16 kb),
    HG01243.2 and NA19043.1 (100 bp each). HMM-Flagger labels them all
    `Hap`, so it does not catch these
  - So rows are drawn from each contig's own sequence from its first piece
    to its last, not from the walk's pieces, and genes are called over
    that whole stretch; a run of N is a plain gap in the row's line, with
    no copies called in it. The page's cut is not changed: the graph view
    refuses this window, and the trim to `context` is documented reader
    behaviour
  - Over the whole stretch Table S3 matches 75 of 81, against 74 over the
    walked pieces; the one row that changes, HG01243.1, compares two
    assemblies, so S3 does not choose between the rules. The rule follows
    from what is drawn. HG02071.1 stays a miss (4 AMY1 against the paper's
    Verkko 5; its clip holds 102 kb of N)
- Ribbons stay. The owner's minimum for showing individual walks is a true
  multi-way synteny display: alignment ribbons between adjacent rows and each
  row's own gene models. A ribbonless view is the walk-rows picture they have
  rejected, and the first mock of 14 December, drawn without ribbons, is
  evidence for the genes only
- Ribbons come from pairwise alignments of neighbouring haplotypes' own
  sequences, not from shared graph nodes. Over 207 gene copies in 28 adjacent
  pairs, graph-node ribbons sent 88 copies to several copies at once and 5 to
  another gene family; the rule below sends 129 to a copy of the same family,
  none to another family, leaves 77 blank and crosses nowhere
- The ribbon rule, in order (`ribbon-tally-rule.tsv`, `verify-stretches.tsv`
  and the still `amy1-ribbons-alignment-MOCK.png` in the evidence folder):
  - Align row k (query) to row k+1 (target) with
    `minimap2 -c -x asm5 --secondary=yes -N 50 -p 0.5`; keep alignments,
    primary and secondary, of 2,000 bp or more at identity 1 − de of 0.95 or
    more
  - Cut each at every insertion or deletion of 1 kb or more in its CIGAR and
    keep the pieces of 2 kb or more in both rows, so a deletion is blank on
    the row that has the sequence
  - The flank strand is the strand of the longest piece over the query's
    first 10 kb and its last 10 kb; where they differ, the strand with the
    most aligned query bases
  - The chain is the set of flank-strand pieces that increases in both rows
    without overlap and has the largest summed query length; a tie goes to
    the predecessor ending earliest in the query, then to the earlier piece
  - A chain member is drawn only if no other piece covers half or more of
    its interval on either row; one reaching within 1 kb of a row end that
    fails is drawn only over positions no other piece covers, in runs of 1 kb
    or more
  - A piece that overlaps no other piece in either row and lies wholly
    inside one gap of the chain in both rows is drawn too
  - Each opposite-strand piece is clipped to its positions inside one chain
    gap in both rows and drawn as an opposite-direction ribbon where the
    clipped run is 2 kb or more in both rows and no other piece overlaps it
  - Everything else is blank, with no mark; the owner ruled out bands that
    mark unpaired repeat copies
- What the rule's opposite-direction ribbons are: real inversions. The 22.8
  kb spacer between the forward and the reversed AMY1 aligns only in reverse
  between NA18959.2 and HG04204.2 (22,842 bp, 99.95%) and only forward in
  the control HG02717.1 and HG03369.2; gene order and gene orientation do
  not show it. A 110.6 kb inversion between NA20870.2 and HG02451.1 flips
  AMYP1
- What the rule misses, to settle in the build: of 69 stretches tested by
  aligning both ways, no opposite-direction ribbon sits over a stretch that
  aligns forward, but 18 real inversions are left blank because their
  reverse alignments overlap other reverse alignments, mostly in high-copy
  rows, and 4 are drawn over their core only. Orientation can be read where
  register cannot: where every piece over a chain gap is on the opposite
  strand, the stretch is inverted whichever copy pairs with which. The
  standing test is `verify-stretches`: an opposite-direction ribbon exactly
  where a stretch aligns only in reverse, with planted flips and a planted
  deletion
- Display: the settings that exist (the locus window in
  `pangenomeLoci.ts`, `laneGeneTracks`, family colour and name by jexl) and
  three pieces of new code:
  one bp scale across lanes (`laneDecision.ts` `SCALE_LADDER` in
  jbrowse-components), a pick by length that is not by row (jb2hubs
  `syntenyLanes`), and gaps and several contig pieces per haplotype (the
  display's `pickContig` draws one contig per lane)
- The page states its limits briefly: counts are checked and order is not;
  AMY2Ap is read as AMYP1; HG002 is left out; the three reassembled samples
  are marked "differs from Bolognini et al. 2024 reassembly", not hidden
- Review on a branch before main in jbrowse-components and jb2hubs, a real
  before and after of the AMY1 page for the owner, a Fable go/no-go, then
  release

## Not part of this

- LPA: KIV-2 needs a rule of its own, not gene bodies
- The papers' coloured repeat segments and structure classes
- Bands that mark repeat copies as unpaired: the owner ruled those out on 6
  December
- A left-out stretch is drawn as a plain gap in the row's line with no
  length claimed; the owner dislikes `//` break marks
