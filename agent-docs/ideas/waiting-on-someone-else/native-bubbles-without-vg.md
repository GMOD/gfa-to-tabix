---
name: native-bubbles-without-vg
description: gfa-to-tabix could find a plain GFA's top-level bubbles itself, with a superbubble or snarl algorithm, instead of reading them from a vg deconstruct VCF; no format change, but no user lacks vg yet. Folding the coarse tier by bubble depth was rejected in the same review, 2026-12-19.
metadata:
  repo: gfa-to-tabix
---

# Bubbles found without vg

## Today

- `gfa-to-tabix bubbles --snarls` writes the bubble BED for a plain GFA
  from a `vg deconstruct -a` VCF, keeping the top-level records
  (`src/bubbles.rs`). `pggb -V` already writes that VCF
  (`docs/subcommands.md`)
- An rGFA gets its bubbles from `gfatools bubble`

## The proposal

Find the top-level bubbles in gfa-to-tabix itself, with a linear-time
superbubble algorithm or snarls from a cactus graph, and write the same
gfatools columns. Neither format changes: the bubble BED is gfatools'
layout, and `--snarls` is only its source.

## What it must match

A native finder can disagree with vg's records, and the plugin draws its
bubble halo from them:

- `inversion`, from which segments a traversal turns
- `walks`, `shortest` and `longest`, which vg counts over the traversals
  haplotypes take; a count over the graph differs, and is unbounded in a
  cycle
- snarls with a boundary off the reference, for which vg writes no record
- spans where the reference passes a boundary node twice
- which snarls are top level

The check: a row-for-row diff against `bubbles --snarls` on Minigraph-Cactus
chr22 and pggb chrY, with every difference explained.

## Not part of this: folding the coarse tier by bubble depth

Rejected 2026-12-19. `src/fold.rs` ports bandage-core's `foldVariants`, and
`scripts/parity-fold.sh` holds the two alike, so the tier and the plugin's
fold of a fine cut agree at the zoom where one hands over to the other. A
fold by depth would break that, and the track's `foldBelowBp` would then
misstate what the tier folded.

## What it waits on

A user with a plain GFA who cannot run vg.
