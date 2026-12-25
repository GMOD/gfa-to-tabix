#!/bin/bash
# build-coarse-tiers.sh <gfa-to-tabix binary> <out dir> [name ...]
#
# Builds the twelve hosted coarse tiers from the sources jb2hubs
# website/pangenome-config/hosted-files.tsv names (the paths are ada's): the eight
# the jb2hubs pangenomes read, and four minigraph graphs that only
# jbrowse-components' demos and tutorials read. A track draws its walk file up close
# and the tier zoomed out. A minigraph graph's tier is folded from the rGFA, without
# what `from-gaf` added to it for the walks: in four of five species other assemblies of the
# same strains show that less often than what the rGFA holds
# (agent-docs/todo/from-gaf-adds-changes-that-are-not-there.md).
# Rebuild all twelve with one
# version: jb2hubs' `pnpm check-hosted-files` fails while configs read tiers of
# two. One at a time, as <out>/<name>.fold10000.graph.bed.gz and .tbi:
# `fold --below 10000 --layout anchored --drop-n-skips`, with --add for a name
# coarse-tier-lists/ has a list of. Each source is held to its recorded sha256
# first. Each tier then goes through check-tier-source.py, against its graph and
# list, check-tier-walks.py, against its track's walk file, and check-tier.sh, on the
# windows a track cuts: <out>/<name>.source.log, <name>.walks.log, <name>.missing.tsv,
# <name>.check.log and <name>.check.jsonl. Writes <out>/SHA256SUMS. Exits 1 if a
# source's sha256 differs, a build fails or either .py check does; a window
# check-tier.sh fails is reported, not fatal: fly chr3R:20-22 Mb and chr2L:6-10 Mb
# (2 windows), tomato chr5:15-20 Mb and chr9:42-46 Mb (2 windows) and dog
# chr26:34-36 Mb cut a piece with no reference (agent-docs/todo/allele-spanning-cut-drawn-detached.md).
set -uo pipefail
bin=$(realpath "$1"); out=$2; shift 2
here=$(cd "$(dirname "$0")" && pwd)
M=/mnt/sdb/cdiesh
# name  source  sha256  fold options
tiers=$(cat <<TSV
hprc-v2.1-mc-grch38	$M/hprc-sv/hprc-v2.1-mc-grch38.sv.gfa.gz	c5a3be2a218e086d7454895cccd0761a5a61c5f273b022827ac81d6d043cd22d	
fly-dm6-mc3	$M/mc/fly-dm6-mc3/out/fly-dm6-mc3.gfa.gz	79193e805ad0f15354eb1f85a11bc3392cba3f1da20f7cb1ef75d5b9de99e17e	--reference dm6
rice-agis1-mc	$M/mc/rice-agis1-mc/out/rice-agis1-mc.gfa.gz	7b216b02658722d0d1184ce2b2cdeab1a3bd5d3f340ee266c5dcbab9c0ccb3dc	--reference Nipponbare
arabidopsis-tair10-mc	$M/mc/arabidopsis-tair10-mc/out/arabidopsis-tair10-mc.gfa.gz	6c1e3a223770601662682bc7068ada990be6ea674ec0c086bb6c367ddca7a5a8	--reference TAIR10
dog-canfam4-mc	$M/mc/dog-canfam4-mc/out/dog-canfam4-mc.gfa.gz	0e6da4c6db08d6b8a27c05bf10e9720c36662eda677c6b3ec6a994cd93a9cf55	--reference canFam4
bovine-arsucd12-minigraph	$M/bovinePangenome/bovine-arsucd12-minigraph.rgfa.gz	a99c2b55373fe9269b4c0c8ebf75b9ff403a8cbc78a5fa5cb69964945e4d5cb6	
mouse-mm39-minigraph	$M/mousePangenome/out/mouse-mm39-minigraph.rgfa.gz	b888af1c2c5defbcb6e53bfac6f97b4e311d5609fe39acfacfff35487d5d0251	
tomato-microtom-minigraph	$M/tomatoPangenome/build/tomato-microtom-minigraph.rgfa.gz	c1782d278fbf776c99394a89a652ff0d552d4a59bf9ddf99579f65714ad8626c	
arabidopsis-tair10-minigraph	$M/arabidopsisPangenome/build/arabidopsis-tair10-minigraph.rgfa.gz	bca4ff97974a551dc4af39eba797bd05dac892849213b8c6e42b885862c200b8	
celegans-ce11-minigraph	$M/celegans_pangenome/build/celegans-ce11-minigraph.rgfa.gz	daf1aa04f26d0c21f99fcbb7eb394f4efeb73e65c4a4fce4392b241ce3571af4	
fly-dm6-minigraph	$M/flyPangenome/build/fly-dm6-minigraph.rgfa.gz	4e50691a92046725c636b46054e6486e5c7121f3f1cca7250cc2944ebe9b00ed	
rice-agis1-minigraph	$M/ricePangenome/build/rice-agis1-minigraph.rgfa.gz	51221e3c48007c1631f3c010c9abbed4af4387a044ae70f95486f8e8bb3b6d06	
TSV
)
# name  its track's walk file  runs of N  the share of changes of 10 kb or more it may lack
# (counted 12-24, rounded up: HPRC's SV graph lacks some of what its base-level walks
# carry, and a minigraph rGFA what from-gaf added). The walk files with `gapmarks` end a
# line at each gap in an assembly, so `events` lists no change across one
walks=$(cat <<TSV
hprc-v2.1-mc-grch38	$M/hprcCatGenes/walks-gapmarks-2026-12-25/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz	hg38	0.11
fly-dm6-mc3	$M/mc/fly-dm6-mc3/walks-gapmarks-2026-12-25/fly-dm6-mc3.gapmarks.dm6.walks.gz	dm6	0.06
rice-agis1-mc	$M/mc/rice-agis1-mc/walks-gapmarks-2026-12-25/rice-agis1-mc.gapmarks.Nipponbare.walks.gz	-	0.06
arabidopsis-tair10-mc	$M/mc/arabidopsis-tair10-mc/walks-gapmarks-2026-12-25/arabidopsis-tair10-mc.gapmarks.TAIR10.walks.gz	-	0.06
dog-canfam4-mc	$M/mc/dog-canfam4-mc/walks-gapmarks-2026-12-25/dog-canfam4-mc.gapmarks.canFam4.walks.gz	-	0.06
bovine-arsucd12-minigraph	$M/bovineWalks/build/bovine-arsucd12-minigraph.bosTau9.walks.gz	-	0.06
mouse-mm39-minigraph	$M/mousePangenome/walks-gapmarks-2026-12-24/mouse-mm39-minigraph.mm39.walks.gz	mm39	0.27
tomato-microtom-minigraph	$M/tomatoPangenome/walks-gapmarks-2026-12-25/tomato-microtom-minigraph.gapmarks.MicroTom.walks.gz	-	0.11
arabidopsis-tair10-minigraph	$M/walks610/arabidopsis/arabidopsis-tair10-minigraph.TAIR10.walks.gz	-	0.08
celegans-ce11-minigraph	$M/walks610/celegans/celegans-ce11-minigraph.ce11.walks.gz	-	0.15
fly-dm6-minigraph	$M/walks610/fly/fly-dm6-minigraph.dm6.walks.gz	dm6	0.22
rice-agis1-minigraph	$M/walks610/rice/rice-agis1-minigraph.Nipponbare.walks.gz	-	0.06
TSV
)
mkdir -p "$out"
"$bin" --version > "$out/builder.txt"
status=0
while IFS=$'\t' read -r name src sum opts; do
  [ $# -gt 0 ] && [[ " $* " != *" $name "* ]] && continue
  got=$(sha256sum "$src" | cut -d' ' -f1)
  if [ "$got" != "$sum" ]; then echo "$name: source sha256 $got, recorded $sum"; status=1; continue; fi
  edits=(--drop-n-skips)
  [ -f "$here/coarse-tier-lists/$name.tsv" ] && edits+=(--add "$here/coarse-tier-lists/$name.tsv")
  # shellcheck disable=SC2086
  if ! /usr/bin/time -v "$bin" fold "$src" --below 10000 $opts --layout anchored "${edits[@]}" \
      -o "$out/$name.fold10000" > "$out/$name.build.log" 2>&1; then
    echo "$name: build failed, $out/$name.build.log"; status=1; continue
  fi
  # a plain GFA's coordinates come from its own index, the contig-layout one it is
  # published with, read a group of sequences at a time
  index=(); [ -n "$opts" ] && index=(--index "$M/mc/$name/publish/$name.graph.bed.gz")
  if ! "$here/check-tier-source.py" "$out/$name.fold10000.graph.bed.gz" "$src" --below 10000 \
      "${edits[@]}" "${index[@]}" > "$out/$name.source.log" 2>&1; then
    echo "$name: does not hold its graph and list, $out/$name.source.log"; status=1; continue
  fi
  IFS=$'\t' read -r _ walk assembly share <<< "$(grep -P "^$name\t" <<< "$walks")"
  gaps=(); [ "$assembly" != - ] && gaps=(--gaps "$here/assembly-gaps/$assembly.tsv")
  if ! { "$bin" events "$walk" -o "$out/$name" 2> "$out/$name.events.log" &&
    "$here/check-tier-walks.py" "$out/$name.fold10000.graph.bed.gz" "$out/$name.events.gz" --below 10000 \
      "${gaps[@]}" --most-missing "$share" --out "$out/$name.missing.tsv" > "$out/$name.walks.log" 2>&1; }; then
    echo "$name: lacks changes its walk file carries, $out/$name.walks.log"; status=1; continue
  fi
  # shellcheck disable=SC2086
  "$here/check-tier.sh" "$out/$name.fold10000.graph.bed.gz" "$src" $opts \
    --out "$out/$name.check.jsonl" > "$out/$name.check.log" 2>&1
  echo "$name: built; check-tier exit $? ($out/$name.check.log)"
done <<< "$tiers"
(cd "$out" && sha256sum ./*.fold10000.graph.bed.gz* > SHA256SUMS)
exit $status
