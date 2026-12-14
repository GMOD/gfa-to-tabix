---
name: jb2hubs-inversion-rows-vcf-label
description: jb2hubs dropped every row holding an inversion; bring them back only with a label checked against the VCF (ALT is the reverse complement of REF), GSTT1, RHD and FLNA first.
metadata:
  repo: jb2hubs
---

# Inversion rows back, with a VCF-checked label

The pangenome page drops any form with an inversion (pangenomePanels.ts),
since its "N kb inversion" label was read from the walks alone. FLNA's page
is now empty and GSTT1 and RHD lose their inversion rows.

A row may return where the raw VCF record at that place has an ALT that is
the reverse complement of its REF and the row's haplotypes carry that ALT.
The label's size comes from that record. Start with GSTT1, RHD and FLNA,
then add a claims sweep check and a plant that goes red when it is wrong.

The page's own size code (inversionName, pangenomePanels.ts) still takes a
run's span, so 12 kb replaced by 11 kb of other sequence plus 1 kb turned
would read "12 kb inversion". Use the VCF record's size, not that code.
When the rows return, drop the inversion exception from
checkPangenomeGraphs (jb2hubs 098779fb).
