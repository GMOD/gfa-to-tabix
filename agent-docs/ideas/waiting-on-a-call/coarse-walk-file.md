---
name: coarse-walk-file
description: The coarse tier holds nodes and links and no walks, so a wide view of a few haplotypes reads every base-level step. A walk file of the walks folded at 1 kb is an ordinary format 8 file. In a prototype it gave the same variants as a direct fold, 117 of 117, with a 5 Mb read down from 25 s to 0.2 s. Waits on where the fold of the walks is written.
metadata:
  repo: gfa-to-tabix, graph-fold
---

# A coarse tier with walks

The owner asked for this on 26 December: the coarse tier should store coarse
walks. Fold each haplotype's walk under 1 kb at build time, and write the result
with the writer there is, as `<prefix>.fold1000.<ref>.walks.gz`.

[walk-file-overview-tier.md](walk-file-overview-tier.md) has the earlier work,
which ended in the events file. This differs in two ways:

- **Walks keep path order.** An events file cannot say which stretch a path
  reads in reverse; a folded walk does
- **No format change.** It is a format 8 file of a smaller graph, and
  @gmod/gfa-tabix 14 read it as it is

It does not replace the events file, which draws whole chromosomes with counts
over all haplotypes. It is for tubes and rows of named haplotypes at 1 Mb and up.

## Measured, 26 December

From the hosted HPRC v2.1 GRCh38 walk file. `coarse-walk-file-scripts/` folds a
cut at 1 kb with graph-fold 6.2.1, writes it as a GFA, runs
`gfa-to-tabix --walks` 6.3.0 on it and reads that back at 1 kb or more. A variant
is the same where its kind, form, breakpoints, inserted and deleted bp and
haplotypes all are.

| Window | Haplotypes | Read and fold, hosted file | From the coarse file | Variants the same |
|---|--:|--:|--:|--:|
| chr6:29–34 Mb at 10 kb | 4 | 24.7 s | 0.18 s | 8 of 8 |
| chr6:32–33 Mb at 10 kb | 12 | 14.1 s | 0.21 s | 13 of 13 |
| nine windows inside chr6:29–34 Mb, at 1 to 10 kb | 4 | 1.0–13.2 s | 0.02–0.11 s | 93 of 93 |
| chr1:72,298,000-72,349,000 at 10 kb | all | 3.5 s | 0.43 s | 2 of 2 |
| chr16:75,204,000-75,225,000 at 10 kb, an inversion | all | 4.1 s | 0.46 s | 1 of 1 |

- The 5 Mb cut has 270,956 nodes and 1,098,160 steps. Folded at 1 kb it is 120
  nodes and 393 steps, 11.8 kB as a walk file
- Some of the nine windows start or end inside a variant, at C4 and HLA-DRB. One
  gave a mark the direct fold lacks: a walk end of 0 bp at the window's edge,
  chr6:32,500,670 at 5 kb

## Not measured

- **A whole chromosome with all 464 haplotypes:** its size and its build time. The
  windows with all of them are 51 kb and 21 kb
- **HTTP:** the coarse file was on local disk and the hosted one was not. Fetches
  were 0.7 s of a 5 Mb read, so most of the gain is steps not read
- CHM13, a graph whose reference passes a node twice, and megabase inversions.
  Around 8p23.1 and 17q21.31 the hosted walks end at the breakpoints, and a fold
  cannot join what the file has apart

## What has to be settled

- **Positions on the haplotype.** A folded walk is not as long as its contig, so a
  position summed along it is wrong by the bp folded away, as hovers were
  ([stated-hover-position](../../todo/stated-hover-position-on-folded-walks.md)).
  The prototype has this fault. Either rows state each piece's own start, or a
  reader takes haplotype positions from the fine file alone
- **Assembly gaps.** A fold must not bridge missing bases. The pieces on either
  side stay two lines
- **Which file answers.** A reader takes the coarse file where the fold asked for
  is its threshold or more, and the fine one below that. The file has to state its
  threshold and the walk file it is of ([side-file-pairing-rule](side-file-pairing-rule.md))

## The call: where the walks are folded

- **In Rust, as `fold --walks` (recommended).** `fold.rs` is already a port held
  byte for byte to bandage-core's. This would be held to graph-fold's golden
  corpus the same way. A walk folds against the reference alone, but the cuts in
  the reference and the names of shared alleles come from all of them, so it takes
  two passes. graph-fold is 6,900 lines, checks and labels included, and the port
  is of the part that folds
- **In Node, with graph-fold.** No second copy of the rules, but `build` then needs
  Node, and a chromosome of 464 haplotypes has to be fed to it walk by walk

First step either way: chr22 whole, all haplotypes, for the size, the time and the
same comparison over random windows.
