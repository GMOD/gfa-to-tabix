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
