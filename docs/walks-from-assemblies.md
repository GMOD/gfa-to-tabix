# Walks from assemblies: two routes

`--walks` reads a GFA whose haplotypes are W or P lines. A graph built with
`minigraph -cxggs` has neither: it records the variants the assemblies add, not
the path each assembly takes. Two routes give one:

- **`from-gaf`** when a minigraph graph is already built and the paths through
  its structural variants are what a viewer needs: lanes of haplotypes and a
  graph cut along them, in hours.
- **Minigraph-Cactus** when small variants matter, when every member's own
  variants must be in the graph, or when a VCF of each haplotype's genotypes is
  wanted from the same graph.

## What each gives

|                              | `from-gaf` on a minigraph graph                                                                   | Minigraph-Cactus                                                            |
| ---------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Variants in the graph        | structural, 50 bp and over (minigraph's `-L`)                                                     | every size, down to SNPs                                                    |
| An assembly not in the build | gets a walk, but a variant only it carries is not in the graph                                    | must be in the build                                                        |
| Sequence left out            | node visits of a length unlike the contig, or overlapping one placed already: 0.5% (mouse, below) | sequence the clip step removes: a median 3.6% for dog, 4.1% for fly (below) |
| Also written                 | nothing else                                                                                      | a VCF with each haplotype's genotype (`--vcf`), a HAL                       |
| Time measured below          | 4 h for 18 mouse genomes                                                                          | 16 h for 25 dog haplotypes, 9 h for 29 fly genomes                          |

## Align to the graph you have

Commands and rules: [`from-gaf`](subcommands.md#from-gaf). The contigs must be
PanSN-named, and a GAF written without `--vc` is refused. `--walks` then leaves
out each W line that visits no reference node.

**Measured, December 2026, mouse:** mm39 and 18 strains on a minigraph graph of
1.32 million segments. 359 alignments with minigraph 0.21, ten at a time with
two threads each, then `from-gaf` and `--walks` (5.2.0): 4 h 11 min in all on a
24-core server. 80,481 node visits of about 15.8 million were left out (44,142
of a length unlike the contig, 36,339 placed already or off the contig), and
`--walks` left out 2,509 of the 36,489 W lines.

## Build a graph with paths

```bash
cactus-pangenome ./js seqfile.txt --outDir out --outName dog \
  --reference canFam4 --refContigs chr1 chr2 ... chrX \
  --gfa clip full --vcf --maxMemory 100G --maxCores 20
gfa-to-tabix out/dog.gfa.gz --walks --refs canFam4 -o dog
```

- The seqfile names the reference with no suffix and each other haplotype
  `<sample>.<hap>`, so the graph names them `canFam4#0#chr1` and
  `Sonar#2#chr1`, and a diploid's two haplotypes share a sample.
- `--walks` reads the clipped graph, `<name>.gfa.gz`.
- `<name>.stats/clipped-by-genome.tsv` gives each genome's sequence left out,
  and `<name>.WARNING` names a genome that lost much more than the others, such
  as a chromosome that never reached a chromosome graph.

**Measured, November and December 2026, cactus v4.0.0, 20 cores:**

- **Fly:** dm6 and 29 assemblies, 9 h 6 min, 19.7 GB peak. The median genome
  lost 4.1%, the least 1.0%. Two lost their chr3, 43% of their input, which a
  WARNING named.
- **Dog, chromosome 1:** canFam4 and 25 haplotypes, 33 min, 9.9 GB peak, 0.37%
  left out (the most, 1.2%, from canFam6). `--walks` (5.3.0) took 5 s.
- **Dog, whole genome:** canFam4 and the same 25 haplotypes, 15 h 52 min, 60
  GB peak. The median haplotype lost 3.6%, the least 0.15%, the most 4.8%. No
  WARNING. `--walks` (5.3.0) took 1 min 43 s, and `gfa-to-tabix build` 17 min
  at 109 GiB peak for 66.8 million nodes.

cactus v4.0.0 aborts in `cactus_consolidated` at `buildReference.c:67`
(`flower_getAttachedStubEndNumber(flower) % 2 == 0`) on some chromosomes, on
every retry: dog chr3 did, 12 hours in. It is
[cactus#2120](https://github.com/ComparativeGenomicsToolkit/cactus/issues/2120),
fixed by 0a6be744f9 after the release. The dog run went on with `--restart`
and a `cactus_consolidated` built from v4.0.0 plus that commit, bound over the
image's own (`--bind <binary>:/home/cactus/bin/cactus_consolidated`).
