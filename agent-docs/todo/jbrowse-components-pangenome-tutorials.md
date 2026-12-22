---
name: jbrowse-components-pangenome-tutorials
description: jbrowse-components' pangenome tutorials still describe the jb2hubs page's counts, shares, headline and allele-card counts, which remove-claims took out, and not its "too complex" message. Every graph figure was drawn by plugin 13.2.1 to 13.5.0 and wants one sweep after the next plugin release.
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

## Reshoot every graph figure once, after the next plugin release

`node scripts/check-graph-figures.ts` in `website/` lists them with the `jb-shoot`
command: all were drawn by plugin 13.2.1 to 13.5.0, against 13.24.0 live on 12-22.
Wait for the plugin release that takes bandage-core's `tube-fold-strand` (the patch after
35.2.0, from its own session). It changes folded tube maps, so waiting shoots them once.
The plugin's own `img/` wants the same: ten of its figures moved with 13.24.0.

- `pangenome/bovine_whole_chromosome` and `pangenome/hprc_whole_chromosome` are the two
  that show a coarse tier; the configs have read the 6.4.1 tiers since 12-22
- The cattle one shows no change along chr23, and the live view draws nine skips and
  six insertions. Its 210 px track is too short for the key, which takes the pane from
  about 38 Mb of 52 on: make the track taller or turn the key off, and mend the caption, "as
  one line"
- ggbandage's gallery says 84% of haplotypes take the edge past GSTM1's loop. That is
  the graph's count; about 82 of the 462 have the gene all the same (jb2hubs branch
  `takedown-false-copies`), so the page should say so
