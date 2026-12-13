---
name: graph-walks-whole-read-widens-unconfirmed
description: getWholeFormsForRange widens its window on departure records that touch it, edge included, and never checks afterwards that a change crosses the window asked; chr12:405,319-455,319 reads from 319,453, 86 kb out, with no change across its edge, and jb2hubs then says "Haplotypes' changes run past" the window.
metadata:
  repo: graph-walks, jb2hubs
---

# A whole read widens where no change crosses the window

Found triaging the first full claims sweep, 13 December
(`claims-sweep-first-full-run.md`; reader runs in
`ada:~/work/audit-1213/sweeptriage/`).

- `recordsSpan` (`walkFile.ts`) moves the window to the far ends of every
  departure record with `span.end >= window.start && span.start <=
  window.end`, so a record that only abuts an edge widens it: two 5 bp
  deletions ending at 52,243,327 for chr20:52243327-52343327, one 3 bp
  deletion ending at 3,871,609 on HG02668#2 for chr2:3871609-3921609
- `hinted` pads the widened window by `WHOLE_FORMS_PAD_BP` and asks again,
  so one widening leads to the next, and `close` confirms only that nothing
  crosses the widened window, not that the asked one needed widening. On
  chr12:405319-455319, chr4:189705349-189755349 and chr5:97704271-97804271
  `crossedSpan` over the asked window's own read returns it unchanged
- The cost is a wider read (query time) and, on jb2hubs, a false sentence:
  any widening reads "Haplotypes' changes run past {range} so the map reads
  on to where they end" (`pangenomeWalkForms.ts` `widened`,
  `PangenomeRegionBox.tsx`). 11 `page:region-widened` claims of the sweep
- To do in the reader: widen on a record or run that crosses an edge
  strictly, and return the asked window where the closed read shows no run
  of the asked window crossing it. Then regenerate
  `docs/walks-container/checks/vcf-nightly/expected-whole.tsv`, since the
  answered windows change
- Until then jb2hubs could say the sentence only where a run of the read
  crosses the window asked
- Which records widened chr12, chr4 and chr5 is not known: the reader does
  not expose them
