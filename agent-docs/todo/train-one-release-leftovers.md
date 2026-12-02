---
name: train-one-release-leftovers
description: Small things left after the 29 November release of graph-fold 2.0.0, bandage-core 16.0.0 and plugin 10.16.0 and the genomes.jbrowse.org deploy
metadata:
  repo: jb2hubs, jbrowse-plugin-graphgenomeviewer, bandage-core
---

# Train one: leftovers

The release log is in `ada:~/work/walks8-gates/agents/release-1/`.

- **jb2hubs `deploy.sh`** prunes older release folders, keeping two, to bound disk on the origin. The 29 November deploy skipped the prune with an uncommitted `deploy-noprune.sh` (in the release-1 folder), so one extra release sits there. No flag was added: pruning is the script's design. On 2 December the owner approved pruning with every deploy, so run `deploy.sh` as it is and do not copy the `deploy-keep.sh` override from the release folders on ada.
- **Plugin npm description** says "haplotype lanes read from a gbz-base database". That is still true while `GbzBaseSyntenyAdapter` is in the plugin; reword it with the adapter's removal (memory no-gbz-base).
- **`encoding.site`** doesn't reach `figureSvg` exports or the standalone view's `writeGrammar`, the same as `sites`; see `drawing-grammar-after-16.md`.
- **Lines ending in empty space.** At chr18 and chr15, one-ended spokes, which run past the read, end in empty space with no edge mark, and read as sequence that stops. A Fable review called it the closest thing to a false mark still shipping.
