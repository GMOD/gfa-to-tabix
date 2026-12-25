---
name: demo-files-with-no-gaps-marked
description:
  Seven demo and tutorial configs in jbrowse-components read walk files that don't mark the gaps in an assembly, so they still draw the reference across one as deleted. Four can switch to a hosted file, and four graphs need a rebuild.
metadata:
  repo: gfa-to-tabix, jbrowse-components
---

# Demo files with no gaps marked

The genomes site's configs read files whose gaps are marked since 2026-12-25 (ADR 0024).
These don't yet, listed from jbrowse-components at 6ec8f116d0:

| config or page | reads | to do |
|---|---|---|
| `demos/hprc`, `demos/hprc_multiway` | `hprc-v2.1-mc-grch38-f8.GRCh38` | read `hprc-v2.1-mc-grch38.gapmarks.GRCh38` |
| `test_data/tomato_sv_loci`, `pangenome_tomato.md` | `tomato-microtom-minigraph.MicroTom` | read `.gapmarks.MicroTom` |
| `test_data/graphgenomeview/hprc.json` | `hprc-v2.1-mc-chm13-f8.CHM13` | rebuild, with a list from HPRC's unclipped CHM13 graph |
| `test_data/graphgenomeview/pangenome_rice.json`, `pangenome_rice.md` | `rice-agis1-minigraph.Nipponbare` | rebuild with `from-gaf --gaps` and `--walks --gaps` |
| `test_data/graphgenomeview/pangenome_celegans.json`, `pangenome_celegans.md` | `celegans-ce11-minigraph.ce11` | the same |
| `demos/arabidopsis_pangenome` | `arabidopsis-tair10-minigraph.TAIR10` | the same |

- `paper_hprc.json` pins the files the v5 paper's figures were drawn with, so it stays
- Cattle's 29 assemblies have no gap in the graph, and E. coli's are complete
- How many gaps the three minigraph graphs draw as deletions is not counted
- Fly's minigraph coarse tier, `fly-dm6-minigraph.joined.fold10000`, was folded by 6.4.1 and keeps 3 links at
  gaps in dm6 itself, at chr2R:1.4 Mb and chr3R:3.1 Mb. 6.8.0 leaves them out, as ADR 0024 says. No config
  reads this tier, so it stays
