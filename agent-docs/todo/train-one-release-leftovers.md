---
name: train-one-release-leftovers
description: Small things left after the 29 November release of graph-fold 2.0.0, bandage-core 16.0.0 and plugin 10.16.0 and the genomes.jbrowse.org deploy
metadata:
  repo: jb2hubs, jbrowse-plugin-graphgenomeviewer, ggtubemap, bandage-core
---

# Train one: leftovers

The release log is in `ada:~/work/walks8-gates/agents/release-1/`.

- **jb2hubs `deploy.sh`** prunes older release folders, keeping two, to bound disk on the origin. The 29 November deploy skipped the prune with an uncommitted `deploy-noprune.sh` (in the release-1 folder), so one extra release sits there. No flag was added: pruning is the script's design. The owner was asked whether the next deploy may prune as designed; until they answer, don't run one that prunes.
- **Plugin npm description** says "haplotype lanes read from a gbz-base database". That is still true while `GbzBaseSyntenyAdapter` is in the plugin; reword it with the adapter's removal (memory no-gbz-base).
- **ggtubemap** is being ported to graph-fold 2 by another session, in `~/src/ggtubemap-graph-fold-2` (29 November). A `^1` pin would not hold, since `update-deps.sh` runs `pnpm update --latest`; its daily run already fails at R check on graph-fold 1.3.0's dropped walks count. Its copy of `v8-host.mjs` is one commit behind ggbandage's lint fix (a490095). sequenceTubeMapModern still imports `branchLabel` (`tube-maps-read-removed-graph-fold-api.md`).
- **`encoding.site`** doesn't reach `figureSvg` exports or the standalone view's `writeGrammar`, the same as `sites`; see `drawing-grammar-after-16.md`.
- **Lines ending in empty space.** At chr18 and chr15, one-ended spokes, which run past the read, end in empty space with no edge mark, and read as sequence that stops. A Fable review called it the closest thing to a false mark still shipping.
