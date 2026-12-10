---
name: bandage-core-deletion-key-on-skip-arches
description: bandage-core (since 25.0.0) keys a graph's skip arches "deletion from {ref}"; on jb2hubs' pangenome page, live with core 28.0.1 from 10 December, that key sits under rows that call some of the same haplotypes' changes replacements (C4: "6.4 kb replaced by 26 kb", "33 kb deletion, 6.3 kb replaced by 33 kb"), which reads against the rule that deletion is said only where the other side is 0 bp. The arch is a direct link, so it is true of the link; the plugin and panbandage show the same key.
metadata:
  repo: bandage-core
---

# "deletion from GRCh38" on arches that replacement rows also take

- Core 21 said "skips {ref} sequence", which claimed less
- Decide in core, for every reader at once: keep "deletion" for a direct
  link over reference sequence, or word the arch by what the link does
  ("skips {ref} sequence") and leave "deletion" to rows that hold a
  haplotype's whole change
- Pictures: the 10 December results page for the core 28 move
