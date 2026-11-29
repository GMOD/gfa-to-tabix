---
name: train-one-release-leftovers
description: Small things left after the 29 November release of graph-fold 2.0.0, bandage-core 16.0.0 and plugin 10.16.0 and the genomes.jbrowse.org deploy, two taxonomy pages that now 404 first
metadata:
  repo: jb2hubs, jbrowse-plugin-graphgenomeviewer, ggbandage, ggtubemap, bandage-core
---

# Train one: leftovers

The release log is in `ada:~/work/walks8-gates/agents/release-1/`.

- **genomes.jbrowse.org taxonomy pages.** `/taxonomy/3431267/` and `/taxonomy/749230/` return 404 since release `20261129T191823Z`, and three taxonomy pages are new.
  - They come from jb2hubs main's data, not the walks stack.
  - Trace why they went. If they should stay, fix it and redeploy (the owner said a new jb2hubs deploy is fine).
  - The previous release folders `20261125T201117Z` and `20261125T220823Z` are still on the origin.
- **jb2hubs `deploy.sh`** prunes older release folders with no opt-out. The 29 November deploy used an uncommitted `deploy-noprune.sh` (in the release-1 folder). Add a `--no-prune` flag, or confirm with the owner that pruning is fine.
- **Plugin npm description** still says "haplotype lanes read from a gbz-base database". gbz-base is being removed (memory no-gbz-base); reword it at the next release.
- **ggbandage** `pnpm lint` fails on `scripts/v8-host.mjs:150`. It failed before too, and its CI doesn't run lint.
- **ggtubemap's** daily `update-deps` will try graph-fold 2.0.0 and fail at esbuild on the missing `branchLabel`. That leaves main alone, and the workflow already fails daily. Pin `^1` or port it (`tube-maps-read-removed-graph-fold-api.md`).
- **`encoding.site`** doesn't reach `figureSvg` exports or the standalone view's `writeGrammar`, the same as `sites`; see `drawing-grammar-after-16.md`.
- **Lines ending in empty space.** At chr18 and chr15, one-ended spokes, which run past the read, end in empty space with no edge mark, and read as sequence that stops. A Fable review called it the closest thing to a false mark still shipping.
