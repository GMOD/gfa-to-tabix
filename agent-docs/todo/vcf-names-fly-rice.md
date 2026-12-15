---
name: vcf-names-fly-rice
description: jb2hubs' fly and rice pages on their Minigraph-Cactus branches show no rows until each has a raw vg-deconstruct callset and checks/vcf-names passes on its rows. Filed 2026-12-14.
metadata:
  repo: gfa-to-tabix
---

# Rows for fly and rice wait on their VCF name check

The 14 December refused-window rule keeps fly (forked) and rice (Pup1) rows
off until their callsets exist. When each is built, run
`docs/walks-container/checks/vcf-names/` on the page's rows there, as for
HPRC (`results-20261214.txt`), and send the result to whoever holds the page.

## Fly, run 2026-12-15

`results-fly-20261215.txt`: `DATASET=fly rows.mjs` over the fly page's ten
examples, held to `fly-dm6-mc3.raw.vcf.gz` (jbrowse.org/demos/fly_pangenome/).

- Every row whose name is sized changes qualifies, but where BDSC_1570 has '.'
  (forked, raspberry: its chrX walks a multi-megabase rearrangement there) or a
  record crosses the window (white: BDSC_6027's 2.16 Mb record). Those rows
  are unknown, not wrong.
- The allele-named rows are ineligible by name; held as their marks all would
  qualify but forked's gypsy row, whose mark is written 7.5 kb where
  BDSC_6027's own insertion is 7,377 bp. That is the wording the claims gate's
  row-place took as one allele in 44db890; this check still holds marks by
  their words.
- The plants go red on eligible rows: `size:3` at garnet, `gt:1` at Cyp6g1.

Rice is still open.

