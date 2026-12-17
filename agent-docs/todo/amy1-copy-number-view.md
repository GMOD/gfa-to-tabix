---
name: amy1-copy-number-view
description: Build the amylase showcase as one row per haplotype with genes placed by alignment, for AMY1 only. Evidence of 14 December is in: genes by alignment match Bolognini et al. 2024 Table S3 for 74 of 81 shared haplotypes, where the hosted CAT gene files matched 47 of 90. The 17 split walks are settled (16 December: own runs trimmed by the read plus Minigraph-Cactus clips, rows drawn from whole contig stretches with N runs as gaps); the gene-copy script is on jb2hubs main; ribbons, display and page wiring are built on branches, awaiting the owner's before/after; nothing ships unseen.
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
- Ribbons are built (jb2hubs branches amy1-ribbons and amy1-page on ada,
  ~/work/walks8-gates/agents/amy1-copies/jb2hubs, not pushed; plan in
  ada:~/work/walks8-gates/agents/amy1-plan/plan.txt; reviews in
  `amy1-fable3/` and `amy1-fable4/` beside it). What holds:
  - Rows: GRCh38 and one haplotype for each gene arrangement held by 5 or
    more single-contig haplotypes with no N run, outside the six samples
    Bolognini reassembled (13 rows for about 400 haplotypes), ordered by
    the shortest path of gene-string edits from GRCh38. No counts printed
  - Rule: the spike's alignment, cut and chain steps, then both alignment
    directions must agree, row-unique 31-mers must support a ribbon (20 or
    more for, 2% or fewer against), a gap's opposite-direction piece must
    beat any forward alignment of like identity, and no ribbon may carry a
    copy onto another family, the wrong strand or sequence with no copy.
    Three forward ribbons the last review found doubtful are blanked by a
    committed list with reasons (rib3). One PAF for all 91 row pairs
  - Plants (flips, deletions, replacements by another segment) draw no
    false ribbon over 2 kb, and each strict step has a unit test that fails
    without it
- Known limit: a ribbon says a stretch aligns, within one gene family where
  it carries genes. It does not say which copy is which. With one or two
  whole repeat units deleted from a row (planted, 0.1% divergence), 181 of
  620 plants drew over 2 kb paired to the wrong unit of the same family, up
  to 65.5 kb; near-identical units cannot be told apart from two sequences.
  The page must not say or imply that a ribbon joins the same copy, and a
  blank means no clear match, not no similarity
- Left blank, not faults: about 11 kb at the RNPC3 edge between some pairs,
  where the longer right-hand piece wins the chain and the row-end allowance
  covers chain members only
- Display: `rows.spans` in jbrowse-components (another session, branch
  multiway-row-spans): each lane drawn at GRCh38's scale over its own
  contig stretch, no holes, no change labels. The page opens about 450 kb
  wide from chr1:103,550,001; only the AMY1 example gets the fold, and a
  typed AMY1A or another window keeps the old rules in this version
- The owner, on seeing the before/after (17 December): "its important to
  deliver features like this reliably". Release gates, in addition to the
  next item (page side here, display and go/no-go with the display
  session):
  1. An AMY1 case in `check-pangenome-launches` that fails when the view is
     broken: rows in rows.tsv order, the reference span, gene tracks
     loaded, the adjacent ribbons the PAF holds (counts read from the data,
     not typed), no notice on the track; proven by breaking a span,
     dropping a BED and dropping the PAF in turn
  2. The lanes page on the display version that ships, with
     `@jbrowse/plugin-comparative-adapters` loaded, and every other
     pangenome example rechecked on that version
  3. A staging run on the real hosted files, uploaded under new names with
     nothing overwritten: range requests and CORS work. Waits for the
     owner's yes, as it uploads
  4. The real page driven in a browser: zoom, pan, dragging a row to new
     neighbours, the JBrowse link, a narrow screen, and a failed file
     load saying so rather than showing an empty fold
  5. The page strings in the claims sweep's `templates.tsv`, sweep green
  6. A rollback named before deploying: the releases to return to
- Before a deploy: the owner has seen the before/after and answered; the
  page's new strings go into the claims sweep's `templates.tsv`; a naive
  reader passes the wording; the lanes page loads
  `@jbrowse/plugin-comparative-adapters` (in the display's JBrowse version
  the synteny track and PAF reader moved there, and the lanes fail
  without it); the display (jbrowse-components multiway-row-spans) is
  released first and the page pins it; the hostable files in
  `amy1-copies/host/` are uploaded with the release. Typing AMY1 opening
  this view instead of AMY1A's window (jb2hubs 66ae2d7) waits on the owner
  with the rest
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
