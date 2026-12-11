---
name: jb2hubs-carrier-slack
description: jb2hubs still computes carrier counts no page text reads (changesByCarriers' similarCarriers, pangenomePanels.ts:450-477) and matches a known allele within 1 kb and 10% (pangenomeKnownAlleles.ts); cut the dead count, and hold allele matching to each haplotype's own sides, before any text reads a carrier count again.
metadata:
  repo: jb2hubs
---

# Carriers by slack

The slack-based carrier count (`stateCarriers`) behind the false headline
(`jb2hubs-headline-names-one-size-counts-all.md`) left with jb2hubs b5ee72f.
What is left on jb2hubs main 109e70b4:

- `changesByCarriers` (`pangenomePanels.ts:450-477`) still gives each change
  its `members`, `carriers` and `similarCarriers` (every carrier of a
  `similar` change: same kind, within 10%, overlapping). Only its tests read
  the counts; `PangenomeMap.tsx:323` reads the marks alone. Cut the counts, or
  rebuild them as exact members, so nothing reads the pooled number again.
- Known-allele matching takes a change within 1 kb of the allele's place and
  10% of its size (`PLACEMENT_SLACK_BP`, `SIZE_TOLERANCE`,
  `pangenomeKnownAlleles.ts:61-110`).
- `carriersHere` (`pangenomeProse.ts:268`) states a share of `panel.placed`,
  not of the haplotypes aligned at the allele's site.
