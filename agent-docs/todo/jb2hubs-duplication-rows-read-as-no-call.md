---
name: jb2hubs-duplication-rows-read-as-no-call
description: At chr16:14,932,805-14,952,805 the page puts the 64 haplotypes that pass the window twice in rows named "no call at 14.933 Mb, no call at 14.944 Mb, …", true but silent on the duplication they carry, while the raw VCF gives them genotypes there.
metadata:
  repo: jb2hubs, graph-walks
---

# A duplication reads as "no call"

- Found triaging the first full claims sweep, 13 December
  (`claims-sweep-first-full-run.md`); per-haplotype reads in
  `ada:~/work/agent-pagetruth/`
- 64 haplotypes pass the window twice (the reader's `passedTwice`); a wider
  read puts the copy at 14,928,651-14,961,008 or beyond. The page's rule
  (`calledOver`) gives no call where a stretch is passed twice, so their rows
  are named only by no-call places
- The raw VCF calls them: at 14,951,768 HG00232#2 is 0 and HG00099#1 is 1,
  each passing the site twice
- The rows are true and say nothing of the structure, which is the point of
  the page. Wanted: the page names the copy these haplotypes carry, held to
  the VCF as the rows are

## 13 December: the VCF genotypes twice-passed haplotypes

Per haplotype's own steps against the raw VCF (`ada:~/work/agent-nocall/`):

| window | twice-passed hap × site | passes agree, GT is it | passes differ, GT is one | GT `.` | GT neither |
|---|---|---|---|---|---|
| chr16:14,932,805-14,952,805 | 44,354 | 42,657 | 1,611 | 86 | 0 |
| chr22:18,682,622-18,782,622 | 242,551 | 193,379 | 44,994 | 4,178 | 0 |
| chr1:108,382,573-108,482,573 | 921 | 884 | 37 | 0 | 0 |

- vg deconstruct does not make "no call": its genotype is always one real
  pass's allele, never REF where the passes differ. "No call" is
  overcautious; a checkable statement is "two copies here" with each pass's
  allele
- The rule is restated in the reader (`calledOver`, graph-walks
  `walkDepartures.ts:196`, used at `structuralForms.ts:843`,
  `formsCheck.ts:320`), the page (`pangenomeWalkForms.ts:620`), the sweep
  (`hubsTruth.mjs` `calledAt`) and the nightly (`vcf-nightly.mjs`
  `coverage`), so no gate can contradict it
- Branch `nocall-twice` (cfaf7cd, unpushed): the nightly classes such calls
  `twice-agree`, `twice-different` (red) or `twice-unread` (red); on 14.1.0
  over four windows all 229,305 former reader-empty calls agree, and reading
  a neighbour's steps gives 28 `twice-different`. `expected.tsv` not yet
  regenerated; centromere cost unmeasured
- The nightly holds no record at chr16: all 503 there are nested under a
  top-level record whose line is too long
