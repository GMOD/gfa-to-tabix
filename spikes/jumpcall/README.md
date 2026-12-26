# jumpcall: a spike

Calls deletions and inversions from a GFA that has its bases, outside the viewer. Not released, and nothing uses it.

```
cargo build --release
target/release/jumpcall graph.gfa --reference GRCh38 --evidence jumps.tsv > calls.vcf
```

- **What it asks:** of each jump of 1,000 bp or more, are the 31-letter words of the DNA it passes as often in the
  haplotype, over all its contigs in the graph, as in the reference? There is no window and no rule on sizes
- **What it answers:** `lost`, `kept`, `turned`, `part` or `unknown`. Only `lost`, and inversions, go in the VCF.
  `--evidence` has every jump and the share of words that are short
- **`tests/plants.py`:** 16 small graphs with known answers
- **`tests/slice.mjs`:** makes human GFA slices from the hosted walk file and HPRC's assemblies
- **`tests/score.py`:** sets the answers beside `known-variants.tsv` and the viewer's

## Outcome, 2026-12-26: use PAV, stop here

HPRC release 2 has each person's PAV, dipcall and SVIM-asm calls on GRCh38, made from the assemblies and not from a graph
([index](https://github.com/wwliao/hprc_release2_variant_calling)). PAV names nearly the same haplotypes as this does: 4 of
4 at the fetal globins, 126 of 126 at CFHR, 190 of 190 for FLNA's inversion, 9 of 9 for one at RHD. dipcall and SVIM-asm
miss many of the large ones. `tests/read-hprc-calls.sh` and `tests/compare-pav.py` made the comparison.

Two reviews tried to break this program:

- **On a slice it is right.** All 1,928 definite answers in five slices agree with aligning each haplotype
- **It would not hold on a whole genome.** Words are counted over the whole haplotype, so a gain or loss of a repeat
  elsewhere changes an answer. With nine slices in one GFA, 177 of 348 right answers at chr12:38.8 Mb became `part`
- **A genotype of 0 can be wrong:** the haplotype has the deletion with ends a few bp off. 33 at C4
- **The INV rule is wrong as written.** It can call the forward stretch between two turned ones
- **`tests/plants.py` is weak.** It passed a copy with nine faults put in at once

## Result, 2026-12-26

18 human slices, 463 haplotypes, 19 places of the table: 17 have the table's exact number and two are one short, with
that haplotype under `part` (GSTM1, chr12:38.8 Mb). bandage-core 40.3.0 has 12 of the 19.

## What it doesn't show

- The table is no outside check for every row: some of its numbers came from the graph, or from counts like this one
- The slices are around known places. Calls that are not in the table were not checked, such as a 33 kb inversion at RHD
- **One deletion can come out several times.** The graph says where a copy is missing, and two haplotypes can differ by a
  few bases. In a pggb graph that merges C4's copies, one missing copy is 26 calls
- A copy that differs in 1 letter of 20 shares only a fifth of its words, and would read as lost
- `lost` is 80% of the words or more, and `kept` 20% or less. Few jumps fall between, but the two numbers are chosen
- It holds the whole GFA in memory. The human one is 64 GB compressed, so a whole genome needs another reader
- minigraph's GFAs lack each haplotype's own bases, as mouse's does
