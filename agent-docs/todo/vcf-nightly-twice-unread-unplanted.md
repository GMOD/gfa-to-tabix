---
name: vcf-nightly-twice-unread-unplanted
description: The VCF nightly's twice-unread class (a haplotype's steps could not be read) has no plant, so it is not proven to go red; add one to plant.sh and plants.sh. Filed 2026-12-14.
metadata:
  repo: gfa-to-tabix
---

# twice-unread has no plant

The strands plant proves twice-different fires. Nothing makes the
getCutForRange read behind passesOf fail, so twice-unread has never gone red.
Add a plant that throws from getCutForRange where a read has a haplotype
that passes a site twice, and hold it to twice-unread in plants.sh.
