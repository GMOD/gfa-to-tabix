---
name: circular-lines
description: A GFA line whose last step links to its first (mtDNA, plasmids) loses its end stretches in a walk-file read; a study proposes one skippable header line per closed line and a reader join, a format addition that waits on ADR 0011's three Fable reviews (brief ready; every config's Fable quota is out until 9 December).
metadata:
  repo: gfa-to-tabix
---

# Circular lines in walk files

- **Asked by** the pantubemap session (haplotubemap-46), 6 December; its Toxoplasma mtDNA example works around it by rotating every circle (`~/src/gmod/haplotubemap` scripts/toxo-mt/block_graph.py `rotate`, commit 600e214).
- **Study:** `~/src/walks8-evidence/circular-20261206/` (`findings.txt`, `minimal/`, toxo walk files, an HPRC chrM check). Nothing is lost at write time; the closing step is stored nowhere, since the spec forbids a record at a line's ends; the cut trims each fragment to its reference steps, so end stretches come back as a length only. Toxo: 30.0% of haplotype bases not drawn unrotated, 17.5% after the rotation workaround. HPRC chrM loses nothing.
- **Proposed (study's option c):** a skippable header line per line the GFA closes, stating that fact of the input; readers join the stored tail to the stored head through it, where one tile holds the circle. Rejected by the study: writer rotation (needs offsets past a line's length or a forbidden end record) and a reader-only wrap (cannot tell a circle from a linear contig). A reader-only step true of every line: return stored end stretches instead of trimming them.
- **Next:** run the three Fable reviews with `reviews/brief.txt` and three lenses (format referee, reader implementer, biologist user), e.g. `CLAUDE_CONFIG_DIR=~/.claude2 claude -p --model claude-fable-5-2` once its quota resets (9 December 3am ET; ~/.claude 11 December, ~/.claude3 13 December). Nothing is built until they agree; then tell haplotubemap-46 what pantubemap adopts.
- **Fixtures since moved** (pantubemap main 84b9354): the MemPanG26 graph left pantubemap for provenance; the unrotated repro is still `git show 600e214^:exampleData/toxo-mt/toxo-mt.gfa` there. The kept rebuild, exampleData/toxo-mt-paper/toxo-mt-paper.gfa, measures 4.3% of circle bases length only over circle7 and 37.7% over circle3.
