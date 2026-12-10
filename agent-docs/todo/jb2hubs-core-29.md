---
name: jb2hubs-core-29
description: jb2hubs' pangenome page still draws with bandage-core 28.0.2, whose graph key says "deletion from GRCh38 chr1" and labels a gene "(part shown)"; take 29.0.0, already green against its packed tarball, check it on a dev server and production, and deploy from ada.
metadata:
  repo: jb2hubs
---

# jb2hubs on bandage-core 29.0.0

- The page's worker (`website/src/pangenome/pangenomeGraphLayout.worker.ts`)
  draws with figureSvg from bandage-core 28.0.2, so the hosted graph still
  reads "deletion from {ref}" and labels genes in a gold frame
- 29.0.0 needs no code change there: on 2026-12-10 the packed figure-wording
  tarball passed jb2hubs main c74e0c01's typecheck, the website's 955 tests,
  check-pangenome-graphs on a dev server and the claims gate with `--hubs`
- Left: bump the pin, run `pnpm check-pangenome-graphs` against a dev server
  and then production, as `website/src/pangenome/CLAUDE.md` asks, and deploy
  from ada (ada refused ssh that day)
- jb2hubs main's `pnpm lint` fails on its own
  `scripts/checkPangenomeGraphs.mjs:224` (prefer-nullish-coalescing), and
  hubtools' test fetches UCSC and fails when that host refuses; neither comes
  from core
