---
name: jb2hubs-allele-card-in-panel-text
description: On jb2hubs' pangenome page an allele card falls back to a hand-written "In this panel: 229 of the 462 haplotypes." (`inPanel` in pangenomeLoci.ts) when the read counts no carriers, as on UGT2B17's shifted reads (chr4:68462500-68612500, chr4:68537500-68687500): a count the read does not hold, on the page since November; three more card strings there keep a gene's name where the claims sweep expects its placeholder.
metadata:
  repo: jb2hubs
---

# The allele card states a count the read does not hold

- Say less: where a read counts no carriers, show no count, or say the
  allele is not read whole in this window
- The sweep with zoomed and shifted reads is red on four unlisted card
  strings there (Haptoglobin, GSTT1 names unreplaced; the "In this panel"
  sentence); list them once the card is true
- Runs: `ada:~/work/rows-finish/`
