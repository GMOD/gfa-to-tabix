---
name: jbrowse-components-pangenome-tutorials
description: jbrowse-components' pangenome tutorials still describe the jb2hubs page's counts, shares, headline and allele-card counts, which remove-claims took out, and not its "too complex" message. The graph figures of the pages being rewritten are still from plugin 13.2.1 to 13.5.0.
metadata:
  repo: jbrowse-components
---

# Pangenome tutorials after remove-claims

`website/docs/tutorials/pangenome_*.md` in jbrowse-components should match
the page on genomes.jbrowse.org. It no longer shows any of these:
- haplotype counts or shares beside rows
- the headline and reading sentences
- inversion rows
- allele-card carrier counts

Where it cannot summarize a window, it shows only "This region is too
complex for this page to summarize." Retake any screenshot that shows
counts. That repo lands from its primary checkout.

## The graph figures

The cattle, rice, tomato and graph view figures were drawn again by plugin 13.24.1 on
12-22. `node scripts/check-graph-figures.ts` in `website/` lists them again since plugin
13.25.0, which changed tube maps alone, and none of them is one. Only these want work:

- Arabidopsis, dog, fly, mouse, C. elegans, cactus and pggb figures and tours. The
  tutorial session is rewriting those pages around stacked genomes, which deletes most of
  them. Reshoot what is left once its branches land
- `paper/hprc_rows_graph_vs_minimap2`, left alone on purpose: the paper is in proof and
  the picture is the same

ggbandage's gallery says 84% of haplotypes take the edge past GSTM1's loop. That is the
graph's count; about 82 of the 462 have the gene all the same (jb2hubs branch
`takedown-false-copies`), so the page should say so.
