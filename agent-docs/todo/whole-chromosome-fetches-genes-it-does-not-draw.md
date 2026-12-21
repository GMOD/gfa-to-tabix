---
name: whole-chromosome-fetches-genes-it-does-not-draw
description:
  Plugin 13.16.0 on whole HPRC chr1 makes 120 requests (6.5 MB) for the genes of the haplotypes whose alleles are drawn as rings, where no exon is drawn; measured 12-21.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# A whole chromosome fetches haplotype genes it does not draw

`ownGeneReads` (`src/GraphGenomeView/pane/launchViews.ts`) reads the gene
track of every haplotype with a node off the reference, whatever the zoom.
Before 13.16.0 whole chromosomes drew one node, so it read nothing. Now they
draw 150 at chr1, as rings, and it reads 80 gene files and their
chrom.sizes: 367 requests and 17.7 MB against 242 and 8.6 MB.

It cannot simply stop on a coarse cut: at 10 Mb (chr15's GOLGA8S) those
exons are drawn. First move: read genes only for nodes drawn long enough to
hold an exon box, and check that whole chr1 and chr15 10 Mb render the same
pixels as before. Request logs:
`ada:~/claude-scratch/coarse-concept-1221/machinery/cost/cost.jsonl`.
