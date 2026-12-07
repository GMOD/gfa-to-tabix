#!/bin/bash
# hubs-plant.sh <dir> <fault>: plants one fault in the jb2hubs website source in <dir> (src/pangenome)
#   nocaption     a graph that folds and says nothing of it: foldCaption returns nothing
#   nocrossing    a change running past the read's edge never takes its haplotype out of the reference row, as at
#                 chr7:73.08 Mb read over 50 kb, where 377 whose 28 kb deletion runs past the read were counted
#                 as GRCh38's structure
#   crossingnet   a change running past the read's edge judged by its net length, not its sides
#   ref98row      no haplotype left out of the reference row: chr7:73.08 Mb over 50 kb reads 98% again
#   ref98head     the headline alone counts the haplotypes left out as the reference row's
#   zoomcount     every change's count one more in a read wider than 30 kb
#   insdel        a range of sides named an insertion or deletion where the other side is not 0 bp
#   widen         in a read wider than 30 kb, a stated range's least size halved
#   throw         the page throws on a read wider than 30 kb
#   insideaspast  a haplotype left out for a change inside the read said to have one running past it
#   partlyaspast  a haplotype left out for a walk that stops inside the read said to have a change running past it
#   partlyname    the row of haplotypes left out named "change of 1 kb or more" where some are only partly aligned
#   tooltip       a word added to each row's tooltip and spoken label: "N of M haplotypes aligned"
set -eu
dir=$1
p=$dir/src/pangenome
plant() {
  local f=$1 from=$2 to=$3
  test "$(grep -cF "$from" "$f")" = 1 || { echo "plant $fault: not one '$from' in $f" >&2; exit 1; }
  FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$f"
  test "$(grep -cF "$to" "$f")" -ge 1
}
fault=$2
case $fault in
  nocaption) plant "$p/pangenomeProse.ts" 'belowBp > 0 ? `Changes under' 'false ? `Changes under' ;;
  nocrossing) plant "$p/pangenomeWalkForms.ts" '(sides.refLength >= floorBp || sides.altLength >= floorBp)' 'sides.refLength < 0' ;;
  crossingnet) plant "$p/pangenomeWalkForms.ts" '(sides.refLength >= floorBp || sides.altLength >= floorBp)' 'Math.abs(run.delta) >= floorBp' ;;
  ref98row) plant "$p/pangenomePanels.ts" 'const leftOut = new Set((result.leftOut ?? []).map(l => l.haplotype))' 'const leftOut = new Set<string>()' ;;
  ref98head) plant "$p/pangenomeProse.ts" ': percent(panel.reference, panel.placed)' ': percent(panel.reference + panel.leftOut, panel.placed)' ;;
  zoomcount) plant "$p/pangenomePanels.ts" 'changes: changesByCarriers(result.forms, result.stateCarriers),' 'changes: changesByCarriers(result.forms, result.stateCarriers).map(c => ({ ...c, carriers: c.carriers + (windowBp > 30_000 ? 1 : 0) })),' ;;
  insdel)
    plant "$p/pangenomePanels.ts" 'refSide?.[1] === 0' 'refSide !== undefined && altSide !== undefined && refSide[1] < altSide[0]'
    plant "$p/pangenomePanels.ts" 'altSide?.[1] === 0' 'refSide !== undefined && altSide !== undefined && altSide[1] < refSide[0]'
    ;;
  widen)
    plant "$p/pangenomePanels.ts" 'const sides = ranges.map(([least, most]) => spacedRange(least, most))' 'const sides = ranges.map(([least, most]) => spacedRange(((globalThis as { plantBp?: number }).plantBp ?? 0) > 30_000 ? Math.round(least / 2) : least, most))'
    plant "$p/pangenomePanels.ts" 'const leftOut = new Set((result.leftOut ?? []).map(l => l.haplotype))' 'const leftOut = new Set((result.leftOut ?? []).map(l => l.haplotype)); (globalThis as { plantBp?: number }).plantBp = windowBp'
    ;;
  throw) plant "$p/pangenomeWalkForms.ts" '  const asked = { start: region.start, end: region.end }' '  if (region.end - region.start > 30_000) throw new Error("planted: no read past 30 kb")
  const asked = { start: region.start, end: region.end }' ;;
  insideaspast) plant "$p/pangenomeWalkForms.ts" "    ? 'inside'" "    ? 'past'" ;;
  partlyaspast) plant "$p/pangenomeWalkForms.ts" "        ? 'partly'" "        ? 'past'" ;;
  partlyname) plant "$p/pangenomeProse.ts" '    ? `change of ${bp(floorBp)} or more, not split out`' '    ? `change of ${bp(floorBp)} or more, not split out`
    : true
    ? `change of ${bp(floorBp)} or more, not split out`' ;;
  tooltip) plant "$p/PangenomeMap.tsx" '`${row.shares} of ${panel.placed} haplotypes`' '`${row.shares} of ${panel.placed} haplotypes aligned`' ;;
  *) echo "no fault $fault" >&2; exit 2 ;;
esac
echo "planted $fault in $p"
