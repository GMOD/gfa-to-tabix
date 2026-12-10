---
name: claims-gate-windows-after-13-4-1
description: The claims gate's windows lack PGA (chr11:61.2 Mb), RHD, HP, HBA and GSTT1, which the 13.4.1 release changed, and its row membership re-implements the page's 500 bp clustering, so a flaw in that rule passes both.
metadata:
  repo: gfa-to-tabix
---

# Gate windows the release changed, and a second rule for rows

- The release of @gmod/gfa-tabix 13.4.1 with jb2hubs' truth-1210 changed rows
  and cards at PGA (chr11:61.2 Mb), RHD, HP, HBA and GSTT1; none is among
  the claims gate's windows (gate.sh), so the gate held them to nothing
- hubsTruth.mjs groups alike changes at one place into one row by the same
  rule the page uses (starts and ends within 500 bp, `SAME_CHANGE_BP`), so a
  flaw in that rule passes both. Hold row membership to a rule of its own,
  such as the raw VCF's allele per haplotype at the site
- Pairs with `claims-gate-windows-and-plants.md` (windows chosen by claim
  family)
