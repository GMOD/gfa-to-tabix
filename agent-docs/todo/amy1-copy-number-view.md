---
name: amy1-copy-number-view
description: Build the amylase showcase as one row per haplotype with genes placed by alignment, for AMY1 only. Evidence of 14 December is in: genes by alignment match Bolognini et al. 2024 Table S3 for 74 of 81 shared haplotypes, where the hosted CAT gene files matched 47 of 90. Starts only after the jb2hubs unlisted-window deploy and the bandage-core 31.1.0 bump are out; five gates below; nothing ships unseen.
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

- The gene-copy script: one BED per assembly from the alignment, the rule
  exactly as above. Its standing test is the Table S3 comparison, red on a
  planted break (a dropped AMY2B copy), with the expected 74 of 81 and the
  named causes of the misses committed so a change in either fails
- Before any display work, settle the 17 split walks: whether the repeated
  49 kb left-out stretch is an extra AMY2B segment or something the cut
  drops. If the cut drops it, fix the cut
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
