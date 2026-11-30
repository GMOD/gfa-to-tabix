---
name: repeat-names-per-stretch-table
description: Repeat names shipped (plugin 10.21.0, off by default) on eleven haplotypes' per-assembly RepeatMasker BEDs read at view time; before it can be on by default it needs every haplotype, and a silent site that says why it is silent. The per-stretch table is the likely shape; put it through independent reviews first.
metadata:
  repo: jbrowse-plugin-graphgenomeviewer, bandage-core, jb2hubs
---

# Repeat names for every haplotype

- What shipped reads one indexed BED per haplotype through the walks adapter
  (`assemblyRepeatsLocation`), eleven haplotypes hosted. With the setting on,
  most sites are silent because their carriers have no file, and a silent site
  looks the same as one no family covers past half, or the setting off: only
  a named site's hover says "Other haplotypes here are not named"
  (`siteNameLines` in bandage-core `src/siteCarriers.ts`).
- Full coverage this way is about 24 GB on the bucket and a view-time read per
  carrier file.
- The fallback measured on 29 November (`name-off-reference-sequence.md`,
  "A per-stretch table instead"): one precomputed table, a row per stretch
  joined exactly on `path hapStart ownBp`, filed under its reference interval;
  one read per window, raw rows, checkable offline, a mismatched table misses
  rather than misnames. Precomputing was already named the better shape if the
  setting is ever on by default.
- Before building: independent reviews on the shape (needed? alternatives?
  what else?), then a hover for a silent site that says which of "no file for
  its carriers", "no family covers half" holds.
