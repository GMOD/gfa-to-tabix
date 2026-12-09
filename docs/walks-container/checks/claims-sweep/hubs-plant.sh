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
# and, each a miscount the same at every width, for hubsTruth.mjs's checks of the page's text:
#   rowcount      each row's count and "N of M" one more than the row holds
#   rowof         each row's "of M" counts the haplotypes with no call too
#   rowshare      each row's share of the haplotypes in rows, not of those placed
#   rowmember     each row says the reference row's haplotype is "among them"
#   rowsizes      each row's stated sizes doubled
#   rowmore       each row's "+N more" one more than it leaves unlisted
#   rowversions   a row of one form says "1 versions grouped here"
#   othercount    "in no row above" one more than it holds
#   othershare    "in no row above" a share of the haplotypes with no call
#   leftoutcount  the left-out row's count doubled
#   leftoutshare  the left-out row a share of the haplotypes split into rows
#   saidpast      the left-out reasons say as many run past the window as have a change inside it
#   saidinside    the left-out reasons say as many have a change inside the window as run past it
#   nocallcount   "N with no call here" one more
#   nocalltotal   "No call for N of M" counts M as those placed
#   notwholecount "N not read whole here" one more
#   notwholetitle "N of M haplotypes have no call ... not read whole" counts those with no call too
#   headshare     the headline's share of GRCh38's structure of those split into rows
#   headleftout   the headline's left-out share doubled
#   readplaced    the reading sentence counts every haplotype as called
#   readall       the reading sentence counts those it sets apart among those it compares
#   readnocall    "The graph has no call for N" one more
#   readnotwhole  "N are not read whole here" one more
#   floor         the reference row's floor doubled: "Each change gains or loses under 2 kb" at 1 kb
#   ruler         each ruler tick 1 Mb on
#   saidpartly    the left-out reasons say one more is aligned to only part of the window, where none is too
#   widenedfrom   "changes run past {range}" names the window read, not the window asked
#   rarereason    the reading sentence sets five apart as having "a structure here that fewer than 1% share", whatever
#                 the window holds
#   readnamed     the reading sentence names the first haplotype it compares as the one it sets apart
#   readkind      the one haplotype set apart for a change is said to insert what it deletes
#   readsize      the one haplotype set apart for a change is said to change twice the size it does
#   abridgedcount the abridged fold counts one more haplotype than it lists
#   genelength    the graph pins each gene 5 kb longer than the annotation has it
#   unmerged      rows that read alike are not merged: at chr1:146.95 Mb "5.63 kb replaced by 13.5 kb, 2.61 kb
#                 replaced by 2.61 kb" holds 42 where 57 make both
#   halved        each row of twice the fewest a row needs split in two rows of one name
# and the two false claims found on the live page (jb2hubs f4d3698), to put back once it is fixed:
#   rowsplit      as unmerged (chr1:146.95 Mb: "5.63 kb replaced by 13.5 kb, 2.61 kb replaced by 2.61 kb" counted
#                 42 where 57-59 make both)
#   rarecompared  the reading sentence sets apart only the reference form's haplotypes, so the other form's are
#                 counted among those whose every change is under the floor (chr5:117.45 Mb: HG04115#2's 2.88 kb
#                 deletion among "the graph's 462", told only as "1 haplotype also carries something rarer")
set -eu
dir=$1
p=$dir/src/pangenome
plant() {
  local f=$1 from=$2 to=$3
  local count='print scalar(() = /\Q$ENV{FIND}\E/g)'
  test "$(FIND=$from perl -0ne "$count" "$f")" = 1 || { echo "plant $fault: not one '$from' in $f" >&2; exit 1; }
  FROM=$from TO=$to perl -0pi -e 's/\Q$ENV{FROM}\E/$ENV{TO}/' "$f"
  test "$(FIND=$to perl -0ne "$count" "$f")" -ge 1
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
  insideaspast)
    plant "$p/pangenomeWalkForms.ts" "      ? { why: 'inside', change: sidesOf(only.parts) }" "      ? { why: 'past' }"
    plant "$p/pangenomeWalkForms.ts" "      : { why: 'inside' }" "      : { why: 'past' }"
    ;;
  partlyaspast) plant "$p/pangenomeWalkForms.ts" "        ? { why: 'partly' }" "        ? { why: 'past' }" ;;
  partlyname) plant "$p/pangenomeProse.ts" '    ? `change of ${bp(floorBp)} or more, not split out`' '    ? `change of ${bp(floorBp)} or more, not split out`
    : true
    ? `change of ${bp(floorBp)} or more, not split out`' ;;
  tooltip) plant "$p/PangenomeMap.tsx" '`${row.shares} of ${panel.placed} haplotypes`' '`${row.shares} of ${panel.placed} haplotypes aligned`' ;;
  rowcount)
    plant "$p/PangenomeMap.tsx" '`${row.shares} of ${panel.placed} haplotypes`' '`${row.shares + 1} of ${panel.placed} haplotypes`'
    plant "$p/PangenomeMap.tsx" '{row.shares}</span>' '{row.shares + 1}</span>'
    ;;
  rowof) plant "$p/PangenomeMap.tsx" '`${row.shares} of ${panel.placed} haplotypes`' '`${row.shares} of ${panel.placed + panel.unplaced} haplotypes`' ;;
  rowshare) plant "$p/PangenomeMap.tsx" 'percent(row.shares, panel.placed)' 'percent(row.shares, panel.rows.reduce((n, r) => n + r.shares, 0))' ;;
  rowmember) plant "$p/PangenomeMap.tsx" '`${row.haplotype} among them`' '`${panel.rows[0]?.haplotype ?? row.haplotype} among them`' ;;
  rowsizes) plant "$p/pangenomePanels.ts" 'const sides = ranges.map(([least, most]) => spacedRange(least, most))' 'const sides = ranges.map(([least, most]) => spacedRange(2 * least, 2 * most))' ;;
  rowmore) plant "$p/pangenomePanels.ts" '? `${head} +${rest.length}${more}`' '? `${head} +${rest.length + 1}${more}`' ;;
  rowversions) plant "$p/PangenomeMap.tsx" '...(row.forms > 1' '...(row.forms > 0' ;;
  othercount) plant "$p/PangenomeMap.tsx" 'count={aligned - shown}' 'count={aligned - shown + 1}' ;;
  othershare) plant "$p/PangenomeMap.tsx" 'share={percent(aligned - shown, aligned)}' 'share={percent(aligned - shown, unplaced)}' ;;
  leftoutcount) plant "$p/PangenomeMap.tsx" 'count={leftOut}' 'count={2 * leftOut}' ;;
  leftoutshare) plant "$p/PangenomeMap.tsx" 'share={percent(leftOut, aligned)}' 'share={percent(leftOut, aligned - leftOut)}' ;;
  saidpast) plant "$p/pangenomeProse.ts" '      n: past,' '      n: inside,' ;;
  saidinside) plant "$p/pangenomeProse.ts" '      n: inside,' '      n: past,' ;;
  nocallcount) plant "$p/PangenomeMap.tsx" 'name={`${uncalled} with no call here`}' 'name={`${uncalled + 1} with no call here`}' ;;
  nocalltotal) plant "$p/PangenomeMap.tsx" 'title={`No call for ${uncalled} of ${total} haplotypes' 'title={`No call for ${uncalled} of ${aligned} haplotypes' ;;
  notwholecount) plant "$p/PangenomeMap.tsx" 'name={`${pastEdge} not read whole here`}' 'name={`${pastEdge + 1} not read whole here`}' ;;
  notwholetitle) plant "$p/PangenomeMap.tsx" 'title={`${pastEdge} of ${total} haplotypes' 'title={`${pastEdge + uncalled} of ${total} haplotypes' ;;
  headshare) plant "$p/pangenomeProse.ts" ': percent(panel.reference, panel.placed)' ': percent(panel.reference, panel.placed - panel.leftOut)' ;;
  headleftout) plant "$p/pangenomeProse.ts" '`${percent(panel.leftOut, panel.placed)} ${leftOutSaid(' '`${percent(2 * panel.leftOut, panel.placed)} ${leftOutSaid(' ;;
  readplaced) plant "$p/pangenomeProse.ts" 'const called = reading.haplotypes - unaligned' 'const called = reading.haplotypes' ;;
  readall) plant "$p/pangenomeProse.ts" 'const compared = called - leftOut' 'const compared = called' ;;
  readnocall) plant "$p/pangenomeProse.ts" '`The ${whose} has no call for ${uncalled.toLocaleString('"'"'en-US'"'"')}.`' '`The ${whose} has no call for ${(uncalled + 1).toLocaleString('"'"'en-US'"'"')}.`' ;;
  readnotwhole) plant "$p/pangenomeProse.ts" '`${reading.pastEdge.toLocaleString('"'"'en-US'"'"')} ${has(reading.pastEdge, '"'"'is'"'"')} not read whole here.`' '`${(reading.pastEdge + 1).toLocaleString('"'"'en-US'"'"')} ${has(reading.pastEdge, '"'"'is'"'"')} not read whole here.`' ;;
  readnamed) plant "$p/pangenomeProse.ts" 'The other, ${one.haplotype}, ' 'The other, ${reading.matrixRows.order[0]}, ' ;;
  readkind) plant "$p/pangenomeProse.ts" '${article(one.change)} ${one.change}' '${article(one.change)} ${one.change.replace('"'"'deletion'"'"', '"'"'insertion'"'"')}' ;;
  readsize) plant "$p/pangenomeProse.ts" '${article(one.change)} ${one.change}' '${article(one.change)} ${one.change.replace(/^[\d.]+/, n => String(2 * Number(n)))}' ;;
  abridgedcount) plant "$p/PangenomeGraph.tsx" '${data.abridged.length} haplotypes are only partly loaded here' '${data.abridged.length + 1} haplotypes are only partly loaded here' ;;
  genelength) plant "$p/pangenomeGraphLayout.worker.ts" '        exons: [{ start, end }],' '        exons: [{ start: start - 5000, end }],
        ...{ start: start - 5000 },' ;;
  halved) plant "$p/pangenomePanels.ts" '  const rows = mergeWritten(grouped)' '  const rows = mergeWritten(grouped).flatMap(r => r.marks.length > 0 && r.shares >= 2 * minCarriers ? [{ ...r, members: r.members.slice(0, r.shares >> 1), shares: r.shares >> 1 }, { ...r, members: r.members.slice(r.shares >> 1), shares: r.shares - (r.shares >> 1) }] : [r])' ;;
  unmerged | rowsplit) plant "$p/pangenomePanels.ts" '  const rows = mergeWritten(grouped)' '  const rows = grouped.toSorted((a, b) => b.shares - a.shares)' ;;
  floor) plant "$p/pangenomeProse.ts" '? `Each change gains or loses under ${bp(panel.floorBp ?? 0)}`' '? `Each change gains or loses under ${bp(2 * (panel.floorBp ?? 0))}`' ;;
  ruler) plant "$p/PangenomeMap.tsx" '{(pos / 1e6).toFixed(digits)}' '{(pos / 1e6 + 1).toFixed(digits)}' ;;
  saidpartly) plant "$p/pangenomeProse.ts" '      n: partly,' '      n: partly + 1,' ;;
  widenedfrom) plant "$p/PangenomeRegionBox.tsx" 'past {formatRegion(answer.widenedFrom)}, so' 'past {formatRegion(answer.region)}, so' ;;
  rarereason) plant "$p/pangenomeProse.ts" 'const rare = underFloor ? [] : reading.rareCarriers' 'const rare = ['"'"'A#1'"'"', '"'"'B#1'"'"', '"'"'C#1'"'"', '"'"'D#1'"'"', '"'"'E#1'"'"']' ;;
  rarecompared) plant "$p/pangenomeAnswer.ts" 'const leftOut = [...(forms.leftOut ?? []), ...(forms.otherLeftOut ?? [])]' 'const leftOut = [...(forms.leftOut ?? [])]' ;;
  *) echo "no fault $fault" >&2; exit 2 ;;
esac
echo "planted $fault in $p"
