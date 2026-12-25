# Walks from assemblies: two routes

`--walks` reads a GFA whose haplotypes are W or P lines. A graph built with
`minigraph -cxggs` has neither, because it holds the variants the assemblies
add and not the path each assembly takes. There are two routes to a graph with
those lines:

- **`from-gaf`**, which takes hours, when a minigraph graph is already built
  and a viewer needs the paths through its structural variants, drawn as lanes
  of haplotypes and a graph cut along them.
- **Minigraph-Cactus** when small variants matter, when every member's own
  variants must be in the graph, or when a VCF of each haplotype's genotypes is
  wanted from the same graph.

## Comparison of `from-gaf` and Minigraph-Cactus

|                              | `from-gaf` on a minigraph graph                                                                                                                    | Minigraph-Cactus                                                            |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Variants in the graph        | 50 bp and over (minigraph's `-L`), and some smaller ones ([rules](subcommands.md#from-gaf))                                                        | every size, down to SNPs                                                    |
| An assembly not in the build | gets a walk, and `from-gaf` adds its indels of 50 bp and over to the graph                                                                         | must be in the build                                                        |
| Sequence left out            | what no primary alignment covers, a second alignment's overlap, and short alignments far from those either side ([rules](subcommands.md#from-gaf)) | sequence the clip step removes: a median 3.6% for dog, 4.1% for fly (below) |
| Also written                 | nothing else                                                                                                                                       | a VCF with each haplotype's genotype (`--vcf`), a HAL                       |
| Time measured below          | 4 h for 18 mouse genomes                                                                                                                           | 16 h for 25 dog haplotypes, 9 h for 29 fly genomes                          |

## `from-gaf`: align assemblies to an existing minigraph graph

For the commands and rules, see
[`from-gaf`](subcommands.md#from-gaf).
The contigs must be PanSN-named, and a GAF written without `--vc` is refused.
`--walks` then leaves out each W line that visits no reference node.

**Measured, December 2026, mouse:** mm39 and 18 strains on a minigraph graph.
Aligning them with minigraph took hours, and `from-gaf` (6.1.0) and `--walks`
a minute or less each. The W lines held nearly all the aligned sequence,
leaving out only where a contig's alignments overlap, and no node sat much
more than 1 kb from where its alignment places it. Since 6.2.0 `from-gaf` also
leaves out short alignments far from those either side, a fraction of a
percent of the aligned sequence in rice.

## Minigraph-Cactus: build a graph with paths

```bash
cactus-pangenome ./js seqfile.txt --outDir out --outName dog \
  --reference canFam4 --refContigs chr1 chr2 ... chrX \
  --gfa clip full --vcf --maxMemory 100G --maxCores 20
gfa-to-tabix gaps out/dog.full.gfa.gz -o gaps.bed
gfa-to-tabix out/dog.gfa.gz --walks --refs canFam4 --gaps gaps.bed -o dog
```

- The seqfile names the reference with no suffix and each other haplotype
  `<sample>.<hap>`, so the graph's paths are named `canFam4#0#chr1` and
  `Sonar#2#chr1`, and a diploid's two haplotypes share a sample.
- `--walks` reads the clipped graph, `<name>.gfa.gz`.
- [`gaps`](subcommands.md#gaps) lists the assemblies' gaps. Without the list a track
  draws the reference across one as deleted, up to 3.7 Mb of it in this graph.
- `<name>.stats/clipped-by-genome.tsv` lists the sequence left out of each
  genome, and `<name>.WARNING` names a genome that lost much more than the others, such
  as a chromosome that never reached a chromosome graph.

**Measured, November and December 2026, cactus v4.0.0, 20 cores:**

- **Fly:** dm6 and 29 assemblies, 9 h 6 min, 19.7 GB peak. Each genome lost
  at least 1.0%, with a median of 4.1%. Two genomes lost their chr3, 43% of
  their input, which a WARNING named.
- **Dog, chromosome 1:** canFam4 and 25 haplotypes, 33 min, 9.9 GB peak, 0.37%
  left out (the most, 1.2%, from canFam6). `--walks` (5.3.0) took 5 s.
- **Dog, whole genome:** canFam4 and the same 25 haplotypes, 15 h 52 min, 60
  GB peak. Each haplotype lost between 0.15% and 4.8%, with a median of 3.6%,
  and cactus wrote no WARNING. `--walks` (5.3.0) took 1 min 43 s, and
  `gfa-to-tabix build` took 17 min at 109 GiB peak for 66.8 million nodes.

cactus v4.0.0 aborts in `cactus_consolidated` at `buildReference.c:67`
(`flower_getAttachedStubEndNumber(flower) % 2 == 0`) on some chromosomes, on
every retry, as dog chr3 did 12 hours in. The abort is
[cactus#2120](https://github.com/ComparativeGenomicsToolkit/cactus/issues/2120),
fixed by 0a6be744f9 after the release. The dog run went on with `--restart`
and a `cactus_consolidated` built from v4.0.0 plus that commit, bound over the
image's own (`--bind <binary>:/home/cactus/bin/cactus_consolidated`).
