---
name: jb2hubs-carrier-slack
description: jb2hubs matches a known allele within 1 kb and 10% (pangenomeKnownAlleles.ts) and states a card's carriers as a share of the placed haplotypes; hold allele matching to each haplotype's own sides, and the share to the haplotypes aligned at the allele's site, before any more text reads a carrier count.
metadata:
  repo: jb2hubs
---

# Carriers by slack

The slack-based carrier count (`stateCarriers`) behind the false headline
(`jb2hubs-headline-names-one-size-counts-all.md`) left with jb2hubs b5ee72f.
jb2hubs 685722ed removed the pooled `similarCarriers` count. What is left:

- Known-allele matching takes a change within 1 kb of the allele's place and
  10% of its size (`PLACEMENT_SLACK_BP`, `SIZE_TOLERANCE`,
  `pangenomeKnownAlleles.ts:61-110`).
- `carriersHere` (`pangenomeProse.ts:268`) states a share of `panel.placed`,
  not of the haplotypes aligned at the allele's site.
