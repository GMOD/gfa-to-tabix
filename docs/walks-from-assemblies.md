# Walks from assemblies: two routes

`--walks` reads a GFA whose haplotypes are W or P lines. A graph built with
`minigraph -cxggs` has neither: it records the variants the assemblies
add, not the path each assembly takes. A set of assemblies gets walks one of
two ways:

- **Align to the graph you have:** map each assembly back onto the minigraph
  graph and write its W lines with [`from-gaf`](subcommands.md#from-gaf)
- **Build a graph with paths:** build with Minigraph-Cactus, which writes a W
  line for every assembly

Both end in the same walk file, read by the same readers.

## What each gives

|                              | `from-gaf` on a minigraph graph                                  | Minigraph-Cactus                                                                 |
| ---------------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Variants in the graph        | structural, 50 bp and over (minigraph's `-L`)                    | every size, down to SNPs                                                         |
| A walk records               | which structural variant nodes a haplotype passes                | the haplotype base for base                                                      |
| An assembly not in the build | gets a walk, but a variant only it carries is not in the graph   | must be in the build                                                             |
| Sequence left out            | node visits whose alignment disagrees, about 0.5% (mouse, below) | sequence the clip step removes: 0.4% for dog chr1, a median 4.1% for fly (below) |
| Also written                 | nothing else                                                     | a VCF with each haplotype's genotype (`--vcf`), a HAL                            |
| Time measured below          | 4 h for 18 mouse genomes                                         | 9 h for 29 fly genomes; a mammal panel takes longer                              |

The reference path visits no node twice either way (`revisited:i:0` in the
walk file's header): `from-gaf` writes it from the rank-0 segments in order,
and Minigraph-Cactus keeps it acyclic unless given `--collapse`.

## Align to the graph you have

```bash
for s in s1 s2; do
  minigraph -cxasm --vc -t8 graph.rgfa.gz $s.fa > $s.gaf
done
gfa-to-tabix from-gaf graph.rgfa.gz s1.gaf s2.gaf -o graph.walks.gfa.gz
gfa-to-tabix graph.walks.gfa.gz --walks --refs ref -o graph
```

- An alignment's nodes follow each other by length, so a walk can drift up to
  1 kb from where the CIGAR places a node. Past that, or across a node whose
  stretch of contig differs from its length by more than 1 kb, the W line
  ends. [from-gaf](subcommands.md#from-gaf) has the rules.
- stderr counts the node visits left out. `--walks` then leaves out each W
  line that visits no reference node.

**Measured, December 2026, mouse:** mm39 and 18 strains on a minigraph graph
of 1.32 million segments. 359 alignments with minigraph 0.21, each of one
strain's chromosome to that chromosome's graph, ten at a time with two threads
each, then `from-gaf` and `--walks` (5.2.0): 4 h 11 min in all on a 24-core
server. 80,481 node visits of about 15.8 million were
left out (44,142 of a length unlike the contig, 36,339 placed already or off
the contig), and `--walks` left out 2,509 of the 36,489 W lines as visiting no
mm39 node.

## Build a graph with paths

```bash
cactus-pangenome ./js seqfile.txt --outDir out --outName dog \
  --reference canFam4 --refContigs chr1 chr2 ... chrX \
  --gfa clip full --vcf --maxMemory 100G --maxCores 20
gfa-to-tabix out/dog.gfa.gz --walks --refs canFam4 -o dog
```

- The seqfile names the reference with no suffix and each other haplotype
  `<sample>.<hap>`, so the graph names them `canFam4#0#chr1` and
  `Sonar#2#chr1`, and a diploid's two haplotypes share a sample
- `--walks` reads the clipped graph, `<name>.gfa.gz`
- `<name>.stats/clipped-by-genome.tsv` gives each genome's sequence left out,
  and `<name>.WARNING` names a genome that lost much more than the others,
  such as a chromosome that never reached a chromosome graph

**Measured, November and December 2026, cactus v4.0.0, 20 cores:**

- **Fly:** dm6 and 29 assemblies, 9 h 6 min, 19.7 GB peak. The median genome
  lost 4.1%, the least 1.0%. Two lost their chr3, 43% of their input, which a
  WARNING named.
- **Dog, chromosome 1:** canFam4 and 25 haplotypes, 33 min, 9.9 GB peak,
  0.37% left out (the most, 1.2%, from canFam6). `--walks` (5.3.0) took 5 s.

## Which to pick

- **`from-gaf`** when a minigraph graph is already built and the paths
  through its structural variants are what a viewer needs: lanes of
  haplotypes and a graph cut along them, in hours.
- **Minigraph-Cactus** when small variants matter, when every member's own
  variants must be in the graph, or when a VCF of each haplotype's genotypes
  is wanted from the same graph.
