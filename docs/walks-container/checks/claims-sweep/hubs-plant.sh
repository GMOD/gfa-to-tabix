#!/bin/bash
# hubs-plant.sh <dir> <fault>: plants one fault in the jb2hubs website source in <dir> (src/pangenome)
#   nocaption     a graph that folds and says nothing of it: foldCaption returns nothing
#   ref98row      no haplotype left out of the reference row: chr7:73.08 Mb over 50 kb reads 98% again
#   ref98head     the headline alone counts the haplotypes left out as the reference row's
#   throw         the page throws on a read wider than 30 kb
#   partlyaspast  a haplotype left out for a walk that stops inside the read said to have a change running past it
#   partlyname    the row of haplotypes left out named "change of 1 kb or more" where some are only partly aligned
#   tooltip       a word added to each row's tooltip and spoken label: "N of M haplotypes aligned"
# and, each a miscount the same at every width, for hubsTruth.mjs's checks of the page's text:
#   rowcount      each row's count and "N of M" one more than the row holds
#   rowof         each row's "of M" counts those placed or not read whole, not those with no call too
#   rowshare      each row's share of the haplotypes in rows, not of every haplotype of the read
#   rowmember     each row says the reference row's haplotype is "among them"
#   rowsizes      each row's stated sizes doubled
#   rowmore       each row's "and N more changes" one more than it leaves unlisted
#   othercount    "in no row above" one more than it holds
#   othershare    "in no row above" a share of the haplotypes with no call
#   leftoutcount  the left-out row's count doubled
#   leftoutshare  the left-out row's share ten times its count's
#   saidpast      the left-out reasons say as many run past the window as have a change inside it
#   saidinside    the left-out reasons say as many have a change inside the window as run past it
#   nocallcount   "N with no call here" one more
#   alltotal      "all haplotypes here" one more than the read holds
#   nocallshare   the no-call row's share ten times its count's
#   nocalltotal   "No call for N of M" counts M as those placed
#   alltotal      "all haplotypes here" one more than the read holds
#   notwholecount the "not read whole here" row's count one more
#   notwholetitle "N of M haplotypes have no call ... not read whole" counts those with no call too
#   headshare     the headline's share of GRCh38's structure of those in rows
#   headleftout   the headline's left-out share doubled
#   readplaced    the reading sentence counts every haplotype as called
#   readall       the reading sentence counts those it sets apart among those it compares
#   readnocall    "The graph has no call for N" one more
#   readnotwhole  the reading sentence sets apart one more as not read whole here
#   floor         the reference row's floor doubled: "No change of 2 kb or more" at 1 kb
#   ruler         each ruler tick 1 Mb on
#   saidpartly    the left-out reasons say one more is aligned to only part of the window, where none is too
#   widenedfrom   "changes run past {range}" names the window read, not the window asked
#   rarereason    the reading sentence sets five apart as having "a structure here that fewer than 1% share", whatever
#                 the window holds
#   readnamed     the reading sentence names the first haplotype it compares as the one it sets apart
#   readkind      the one haplotype set apart for a change is said to insert what it deletes
#   readsize      the one haplotype set apart for a change is said to change twice the size it does
#   abridgedcount the abridged fold counts one more haplotype than it lists
#   abridgedgroups the abridged fold's hover counts those with a call among those with no call
#   graphfloor    the graph's caption says the rows count from twice the read's floor
#   graphfold     the graph's caption says it leaves out changes under half its threshold
#   rowsonly      the graph drawn from the placed haplotypes alone, its caption counting one more of them
#   genelength    the graph pins each gene clipped to the window, so a gene the window holds part of is
#                 labelled as whole
#   rarecompared  the reading sentence sets apart only the reference row's haplotypes, so those in no row are
#                 counted among those whose every change is under the floor (chr5:117.45 Mb: HG04115#2's 2.88 kb
#                 deletion among "the graph's 462")
# and, each a row that is not exactly the haplotypes whose own changes read as its name, or a word of the map
# that the walk file does not hold:
#   moved         one haplotype of the second row drawn shown in the first
#   figure        the first row's name a figure off ("160 bp deletion" for "~260 bp deletion")
#   allele        every change named for the window's first cited allele, whether or not its haplotypes make it
#   noplace       two rows of one name left so, without the places that tell them apart
#   rowdrawn      the map draws one row fewer than the page holds
#   rowsdrawn     the largest row with a change left undrawn
#   region        the heading names a window one base off the one read
#   regionwide    "A window over 300 kb opens in JBrowse only" where the page's limit is 150 kb
#   placewords    each change's place in a name 20 kb on from where its haplotypes make it
#   edgewords     a change running past the window's start said to end after it, and the other way
#   hoverwide     each change's hover states its least sizes halved
#   allelehover   a cited allele's hover states twice the sizes its haplotypes make
#   allelecount   the allele card counts one more carrier than make the allele's change
#   alleletext    the allele card says of the allele what its entry does not
#   allelejoint   the allele card counts a haplotype under its first change whatever else of the allele it makes: GSTM1's
#                 82 with an insertion of a copy beside the deletion counted as "the deletion alone"
#   smallpieces   pieces under 50 bp on both sides never join, so a repeat's change split small vanishes
#   olddenominator shares of those placed alone, as the page had them, leaving out those not read whole
#   edgenarrow    a change past the window's edge that a second read holds whole sized as the window's read has it
#   edgebound     runs past an edge read again up to 300 kb, not the page's 75 kb, so a haplotype whose change runs
#                 148 kb past chr2:242.06 Mb's start is put in a row
#   inpanel       the allele card falls back to its entry's own count where it counts none: "In this panel: 229 of
#                 the 462 haplotypes." on UGT2B17's read shifted left
#   unreadcard    the allele card counts no carriers wherever it reads, saying some are not read whole
#   cardpast      the allele card leaves out carriers whose change runs past the window's edge, read whole
#   copyanywhere  an insertion of an allele's size anywhere in its span counted as its copy beside the deletion
#   nowalked      a run the second read joins taken as read whole though its walk stops short of 50 bp past its end
#   unloadedwhole a run inside the window over contig the read did not load (`loaded: false`) written as a change
# and, each a first row that is not exactly the haplotypes with no change of the floor or more:
#   netonly       a run listed only where it nets or turns the floor: chr2:242.03 Mb's 8 that replace 1 kb by 58 bp in
#                 pieces each under it back in "No change of 1 kb or more"
#   samelength    a stretch replaced by one as long never listed, whatever its length
#   halffloor     a run listed where a side of it reaches half the floor: a row of 600 bp deletions at a 1 kb floor
# and, a joined run one change of its summed sides, alike changes at one place apart where 50 bp or more lies between:
#   evenlook      every replacement drawn as the outline, its two written sizes equal or not
#   swapmember    the first member of each row whose change joins several departures swapped for HG01346#1, whose own
#                 change at GSTM1 is the insertion alone
#   keyalways     the outline's key line on every map, an outline drawn or not
#   zeroname      a stretch in a row's name placed by its 0-based start
#   jitter50      alike changes at one place one item only where starts and ends lie under 50 bp apart: chr7:73.05 Mb's
#                 one 28 kb deletion, its start jittering up to 190 bp, four rows
#   oneplace      alike changes at one place one item wherever they lie: CYP2D6's 4 inserting 14 kb at 42,134,095 in the
#                 row of 38 inserting it 8 kb to the left, drawn at their start
#   runningend    alike changes at one place one item while each starts under 50 bp past the end of those before it,
#                 not where starts and ends lie within 500 bp: deletions of two overlapping tandem copies share a row
#   capcliff      a map of exactly COMPLETE_PANEL_SIZE rows draws only the commonest 7: PGA's 38 kb deletion row hidden
#   cardalone     the allele card says "alone" of a set its haplotypes' runs join to other departures, not the allele's
#                 own words: GSTM1's "the deletion alone"
#   cardparts     the allele card counts each owner by its whole change, not its departures: GSTM1's 82 whose one change
#                 is the deletion and a copy beside it counted as no carrier
# and, the reading sentence:
#   apartnet      a haplotype in no row set apart for a change inside the window only where it nets or turns 1 kb,
#                 so 1.5 kb replaced by 1.4 kb is "a structure here that fewer than 1% share"
# and, who has a call at a place and who is set apart for having none:
#   twicecalled   a haplotype has a call wherever one of its walks covers the place, though it passes it twice:
#                 chr16:14.93 Mb's 64 that walk the window twice read as "No change of 50 bp or more" or by one copy's
#                 57 bp insertion
#   leftoutrows   a haplotype with no change is left out only for a stretch most of the rows' own haplotypes walk:
#                 chr19:24.35 Mb's six that stop 1.3 kb short of the window's end, as all 14 read whole do, in the
#                 first row
#   insidepartly  the reading sentence counts those with a change inside the window as having no call at part of it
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
# the base of the map's shares: panel.placed, or since jb2hubs 85a2bb4 mapTotal(panel)
base=panel.placed
grep -qF 'mapTotal(panel)' "$p/PangenomeMap.tsx" && base='mapTotal(panel)'
# the map's count rows: in PangenomeMap.tsx, or since jb2hubs e1c56be in pangenomeProse.ts's countRows
rows() { if grep -qF "$1" "$p/PangenomeMap.tsx"; then plant "$p/PangenomeMap.tsx" "$1" "$2"; else plant "$p/pangenomeProse.ts" "$3" "$4"; fi; }
case $fault in
  nocaption) plant "$p/pangenomeProse.ts" 'belowBp <= 0' 'true' ;;
  ref98row) plant "$p/pangenomePanels.ts" 'const leftOut = new Set((result.leftOut ?? []).map(l => l.haplotype))' 'const leftOut = new Set<string>()' ;;
  ref98head)
    if grep -qF ': percent(matching, total)' "$p/pangenomeProse.ts"; then
      plant "$p/pangenomeProse.ts" ': percent(matching, total)' ': percent(matching + panel.leftOut, total)'
    elif grep -qF 'percent(matching, panel.placed)' "$p/pangenomeProse.ts"; then
      plant "$p/pangenomeProse.ts" ': percent(matching, panel.placed)' ': percent(matching + panel.leftOut, panel.placed)'
    else
      plant "$p/pangenomeProse.ts" ': percent(panel.reference, panel.placed)' ': percent(panel.reference + panel.leftOut, panel.placed)'
    fi
    ;;
  throw) plant "$p/pangenomeWalkForms.ts" '  const asked = { start: region.start, end: region.end }' '  if (region.end - region.start > 30_000) throw new Error("planted: no read past 30 kb")
  const asked = { start: region.start, end: region.end }' ;;
  partlyaspast) plant "$p/pangenomeWalkForms.ts" "walked.some(w => overlaps(h, w)))
        ? { why: 'partly' }" "walked.some(w => overlaps(h, w)))
        ? { why: 'past' }" ;;
  partlyname) plant "$p/pangenomeProse.ts" '    ? `change of ${bp(floorBp)} or more, not split out`' '    ? `change of ${bp(floorBp)} or more, not split out`
    : true
    ? `change of ${bp(floorBp)} or more, not split out`' ;;
  tooltip) plant "$p/PangenomeMap.tsx" "\`\${row.shares} of \${$base} haplotypes\`" "\`\${row.shares} of \${$base} haplotypes aligned\`" ;;
  rowcount)
    plant "$p/PangenomeMap.tsx" "\`\${row.shares} of \${$base} haplotypes\`" "\`\${row.shares + 1} of \${$base} haplotypes\`"
    plant "$p/PangenomeMap.tsx" '{row.shares}</span>' '{row.shares + 1}</span>'
    ;;
  rowof) plant "$p/PangenomeMap.tsx" '`${row.shares} of ${mapTotal(panel)} haplotypes`' '`${row.shares} of ${panel.placed} haplotypes`' ;;
  rowshare) plant "$p/PangenomeMap.tsx" 'percent(row.shares, mapTotal(panel))' 'percent(row.shares, panel.rows.reduce((n, r) => n + r.shares, 0))' ;;
  rowmember) plant "$p/PangenomeMap.tsx" '`${row.haplotype} among them`' '`${panel.rows[0]?.haplotype ?? row.haplotype} among them`' ;;
  rowsizes) plant "$p/pangenomePanels.ts" 'const sides = ranges.map(([least, most]) => spacedRange(least, most))' 'const sides = ranges.map(([least, most]) => spacedRange(2 * least, 2 * most))' ;;
  othercount) rows 'count={aligned - shown}' 'count={aligned - shown + 1}' 'count: other,' 'count: other + 1,' ;;
  othershare) rows 'share={percent(aligned - shown, aligned)}' 'share={percent(aligned - shown, unplaced)}' 'share: percent(other, total),' 'share: percent(other, unplaced),' ;;
  leftoutcount) rows 'count={leftOut}' 'count={2 * leftOut}' 'count: leftOut,' 'count: 2 * leftOut,' ;;
  leftoutshare) rows 'share={percent(leftOut, aligned)}' 'share={percent(10 * leftOut, aligned)}' 'share: percent(leftOut, total),' 'share: percent(10 * leftOut, total),' ;;
  saidpast) plant "$p/pangenomeProse.ts" '      n: past,' '      n: inside,' ;;
  saidinside) plant "$p/pangenomeProse.ts" '      n: inside,' '      n: past,' ;;
  nocallcount) rows 'name={`${uncalled} with no call here`}' 'name={`${uncalled + 1} with no call here`}' 'count: uncalled,' 'count: uncalled + 1,' ;;
  nocalltotal) rows 'title={`No call for ${uncalled} of ${total} haplotypes' 'title={`No call for ${uncalled} of ${aligned} haplotypes' 'title: `No call for ${uncalled} of ${total} haplotypes' 'title: `No call for ${uncalled} of ${placed} haplotypes' ;;
  notwholecount) rows 'count={pastEdge}' 'count={pastEdge + 1}' 'count: pastEdge,' 'count: pastEdge + 1,' ;;
  notwholetitle) rows 'title={`${pastEdge} of ${total} haplotypes' 'title={`${pastEdge + uncalled} of ${total} haplotypes' 'title: `${pastEdge} of ${total} haplotypes' 'title: `${pastEdge + uncalled} of ${total} haplotypes' ;;
  headshare)
    if grep -qF ': percent(matching, total)' "$p/pangenomeProse.ts"; then
      plant "$p/pangenomeProse.ts" ': percent(matching, total)' ': percent(matching, panel.rows.reduce((n, r) => n + r.shares, 0))'
    elif grep -qF 'percent(matching, panel.placed)' "$p/pangenomeProse.ts"; then
      plant "$p/pangenomeProse.ts" ': percent(matching, panel.placed)' ': percent(matching, panel.rows.reduce((n, r) => n + r.shares, 0))'
    else
      plant "$p/pangenomeProse.ts" ': percent(panel.reference, panel.placed)' ': percent(panel.reference, panel.rows.reduce((n, r) => n + r.shares, 0))'
    fi
    ;;
  headleftout)
    if grep -qF '${percent(panel.leftOut, total)} ${leftOutSaid(' "$p/pangenomeProse.ts"; then
      plant "$p/pangenomeProse.ts" '`${percent(panel.leftOut, total)} ${leftOutSaid(' '`${percent(2 * panel.leftOut, total)} ${leftOutSaid('
    else
      plant "$p/pangenomeProse.ts" '`${percent(panel.leftOut, panel.placed)} ${leftOutSaid(' '`${percent(2 * panel.leftOut, panel.placed)} ${leftOutSaid('
    fi
    ;;
  readplaced) plant "$p/pangenomeProse.ts" 'const called = reading.haplotypes - unaligned' 'const called = reading.haplotypes' ;;
  readall) plant "$p/pangenomeProse.ts" 'const compared = called - leftOut' 'const compared = called' ;;
  readnocall) plant "$p/pangenomeProse.ts" '`The ${whose} has no call for ${uncalled.toLocaleString('"'"'en-US'"'"')}.`' '`The ${whose} has no call for ${(uncalled + 1).toLocaleString('"'"'en-US'"'"')}.`' ;;
  readnotwhole) plant "$p/pangenomeProse.ts" '      n: unread,' '      n: unread + 1,' ;;
  readnamed) plant "$p/pangenomeProse.ts" 'The other, ${one.haplotype}, ' 'The other, ${reading.matrixRows.order[0]}, ' ;;
  readkind) plant "$p/pangenomeProse.ts" 'hasChange(one.change)' 'hasChange(one.change.replace('"'"'deletion'"'"', '"'"'insertion'"'"'))' ;;
  readsize) plant "$p/pangenomeProse.ts" 'hasChange(one.change)' 'hasChange(one.change.replace(/^[\d.]+/, n => String(2 * Number(n))))' ;;
  abridgedcount)
    if grep -qF 'only partly loaded here' "$p/PangenomeGraph.tsx"; then
      plant "$p/PangenomeGraph.tsx" '${data.abridged.length} haplotypes are only partly loaded here' '${data.abridged.length + 1} haplotypes are only partly loaded here'
    else
      plant "$p/PangenomeGraph.tsx" '{abridgedSummary(data.abridged.length)}' '{abridgedSummary(data.abridged.length + 1)}'
    fi
    ;;
  nocallshare) plant "$p/pangenomeProse.ts" 'share: percent(uncalled, total),' 'share: percent(10 * uncalled, total),' ;;
  alltotal) plant "$p/pangenomeProse.ts" "{ name: 'all haplotypes here', count: total }" "{ name: 'all haplotypes here', count: total + 1 }" ;;
  abridgedgroups) plant "$p/pangenomeGraphLayout.ts" 'noCall: haplotypes.length - inCalled - inNotWhole,' 'noCall: haplotypes.length - inNotWhole,' ;;
  graphfloor) plant "$p/pangenomeProse.ts" 'which the rows count from ${bp(rowsFloorBp)}' 'which the rows count from ${bp(2 * rowsFloorBp)}' ;;
  graphfold) plant "$p/pangenomeProse.ts" 'The graph leaves out changes under ${bp(belowBp)}, which' 'The graph leaves out changes under ${bp(belowBp / 2)}, which' ;;
  rowsonly)
    plant "$p/pangenomeGraphLayout.ts" 'draw(haplotypes).catch((e: unknown) => {' "Promise.reject(Object.assign(new Error('planted'), { regionTooLarge: true })).catch((e: unknown) => {"
    plant "$p/pangenomeGraphLayout.ts" 'drawn: placed.length,' 'drawn: placed.length + 1,'
    ;;
  genelength) plant "$p/pangenomeGraphLayout.worker.ts" '    genes: pinned(genes, graph.referencePath),' '    genes: pinned(genes.map(g => ({ ...g, start: Math.max(g.start, region.start), end: Math.min(g.end, region.end) })), graph.referencePath),' ;;
  floor) plant "$p/pangenomeProse.ts" ': `No change of ${bp(panel.floorBp)} or more`' ': `No change of ${bp(2 * panel.floorBp)} or more`' ;;
  ruler) plant "$p/PangenomeMap.tsx" '{(pos / 1e6).toFixed(digits)}' '{(pos / 1e6 + 1).toFixed(digits)}' ;;
  saidpartly) plant "$p/pangenomeProse.ts" '      n: partly,' '      n: partly + 1,' ;;
  widenedfrom) plant "$p/PangenomeRegionBox.tsx" 'past {formatRegion(answer.widenedFrom)}, so' 'past {formatRegion(answer.region)}, so' ;;
  rarereason) plant "$p/pangenomeProse.ts" '  const { floorBp, rareCarriers } = reading' "  const { floorBp } = reading
  const rareCarriers = ['A#1', 'B#1', 'C#1', 'D#1', 'E#1']" ;;
  rarecompared) plant "$p/pangenomeAnswer.ts" 'const leftOut = [...(forms.leftOut ?? []), ...(forms.otherLeftOut ?? [])]' 'const leftOut = [...(forms.leftOut ?? [])]' ;;
  rowmore) plant "$p/pangenomePanels.ts" '  n === 1 ? '"'"' and 1 more change'"'"' : ` and ${n} more changes`' '  n === 0 ? '"'"' and 1 more change'"'"' : ` and ${n + 1} more changes`' ;;
  moved) plant "$p/pangenomePanels.ts" '      members: r.members,' '      members:
        i === 0
          ? r.members.concat((drawn[1]?.members ?? []).slice(0, 1))
          : i === 1
            ? r.members.slice(1)
            : r.members,' ;;
  figure) plant "$p/pangenomePanels.ts" "    const label = names[i] ?? ''" "    const label =
      i === 0
        ? (names[i] ?? '').replace(/\\d/, d => String((Number(d) + 9) % 10))
        : (names[i] ?? '')" ;;
  allele) plant "$p/pangenomePanels.ts" '  return first && found.every(f => f?.drawn.label === first.drawn.label)
    ? first
    : undefined' '  const [cited] = alleles
  return cited?.drawn[0] && owners.length > 0
    ? { allele: cited, drawn: cited.drawn[0] }
    : undefined' ;;
  noplace) plant "$p/pangenomePanels.ts" '        return r && repeated(held)(name) ? stage(r) : name' '        return r && repeated(held)(name) ? name : name' ;;
  rowdrawn) plant "$p/PangenomeMap.tsx" '{rows.map(row => {' '{rows.slice(0, -1).map(row => {' ;;
  rowsdrawn) plant "$p/pangenomePanels.ts" '  const drawn =
    others.length <= completeSize ? others : others.slice(0, size - 1)' '  const drawn = others.slice(1, size)' ;;
  region) plant "$p/PangenomeRegionBox.tsx" "{answer.title ?? located}{' '}" "{answer.title ?? located.replace(/,(\\d{3})-/, (_, d) => \`,\${String(Number(d) + 1).padStart(3, '0')}-\`)}{' '}" ;;
  regionwide) plant "$p/PangenomeRegionBox.tsx" 'A window over {MAX_DETAIL_WINDOW_BP / 1000} kb' 'A window over {MAX_DETAIL_WINDOW_BP / 500} kb' ;;
  placewords) plant "$p/pangenomePanels.ts" '(m.owners ?? []).map(o => firstBase(o.start, o.end))' '(m.owners ?? []).map(o => firstBase(o.start, o.end) + 20_000)' ;;
  edgewords)
    plant "$p/pangenomeWalkForms.ts" "      ? ', starting before this window'" "      ? ', ending after this window!'"
    plant "$p/pangenomeWalkForms.ts" "        ? ', ending after this window'" "        ? ', starting before this window'"
    plant "$p/pangenomeWalkForms.ts" "', ending after this window!'" "', ending after this window'"
    ;;
  hoverwide) plant "$p/pangenomePanels.ts" '        const spread = unionSpread(over)' '        const exact = unionSpread(over)
        const spread = exact && {
          refLength: [Math.floor(exact.refLength[0] / 2), exact.refLength[1]] as const,
          altLength: [Math.floor(exact.altLength[0] / 2), exact.altLength[1]] as const,
        }' ;;
  allelehover) plant "$p/pangenomePanels.ts" '        return cited(r)(m) ? `${wordOf(r)(m)} (${sizes})` : sizes' '        return cited(r)(m)
          ? `${wordOf(r)(m)} (${sizes.replace(/^[\d.]+/, n => String(2 * Number(n)))})`
          : sizes' ;;
  allelecount) plant "$p/pangenomeProse.ts" '`${members.size} of the ${panel.placed} haplotypes (${percent(members.size, panel.placed)})`' '`${members.size + 1} of the ${panel.placed} haplotypes (${percent(members.size + 1, panel.placed)})`' ;;
  alleletext) plant "$p/PangenomeRegionBox.tsx" '<strong>{a.name}.</strong> {a.about}' '<strong>{a.name}.</strong> {a.about} It is common everywhere.' ;;
  allelejoint) plant "$p/pangenomeProse.ts" "    const key = sorted.join(',')" "    const key = sorted.slice(0, 1).join(',')" ;;
  olddenominator) plant "$p/pangenomePanels.ts" '        placed:
          result.forms.reduce((n, f) => n + f.members.length, 0) +
          result.pastEdge.length,' '        placed: result.forms.reduce((n, f) => n + f.members.length, 0),' ;;
  smallpieces) plant "$p/pangenomeWalkForms.ts" '  return joinRun(structural.filter(isSmall))
    .concat(joinRun(structural.filter(d => !isSmall(d))))' '  return joinRun(structural.filter(d => !isSmall(d)))' ;;
  edgenarrow) plant "$p/pangenomeWalkForms.ts" '          run: w,' '          run,' ;;
  edgebound) plant "$p/pangenomeWalkForms.ts" 'export const EDGE_READ_BP = MAX_DETAIL_WINDOW_BP / 2' 'export const EDGE_READ_BP = MAX_DETAIL_WINDOW_BP * 2' ;;
  inpanel) plant "$p/pangenomeProse.ts" "      ? 'Not every haplotype is read whole in this window, so no total of its carriers is given here.'" '      ? `In this panel: ${allele.inPanel}.`' ;;
  unreadcard) plant "$p/PangenomeRegionBox.tsx" 'notReadWhole={reading?.pastEdge ?? 0}' 'notReadWhole={(reading?.pastEdge ?? 0) + 1}' ;;
  cardpast) plant "$p/pangenomeKnownAlleles.ts" '    (d.gain ? o.refLength === 0 : o.altLength === 0) &&' '    !o.past &&
    (d.gain ? o.refLength === 0 : o.altLength === 0) &&' ;;
  copyanywhere) plant "$p/pangenomeKnownAlleles.ts" '  d.at === undefined
    ?' '  true
    ?' ;;
  nowalked)
    if grep -qF 'bounded(w) && !unloaded(w) && readWholeIn(w, h.covered, window),' "$p/pangenomeWalkForms.ts"; then
      plant "$p/pangenomeWalkForms.ts" 'bounded(w) && !unloaded(w) && readWholeIn(w, h.covered, window),' 'bounded(w) && !unloaded(w),'
    else
      plant "$p/pangenomeWalkForms.ts" '          whole: bounded(w) && readWholeIn(w, h.covered, window),' '          whole: bounded(w),'
    fi
    ;;
  unloadedwhole) plant "$p/pangenomeWalkForms.ts" '    touches(run, window) && unloaded(run)
      ? { run, whole: false }' '    false
      ? { run, whole: false }' ;;
  netonly) plant "$p/pangenomeWalkForms.ts" 'return Math.max(sides.refLength, sides.altLength) < floorBp' 'return Math.abs(run.delta) < floorBp && run.invertedBp < floorBp' ;;
  samelength) plant "$p/pangenomeWalkForms.ts" 'runs.concat(sameLengthRuns(h.departures)),' 'runs,' ;;
  halffloor) plant "$p/pangenomeWalkForms.ts" 'return Math.max(sides.refLength, sides.altLength) < floorBp' 'return Math.max(sides.refLength, sides.altLength) < floorBp / 2' ;;
  apartnet) plant "$p/pangenomeWalkForms.ts" 'i.change && !i.change.before && !i.change.after ? [i.change] : [],' 'i.change && !i.change.before && !i.change.after && (i.change.inverted || Math.abs(i.change.altLength - i.change.refLength) >= 1000) ? [i.change] : [],' ;;
  evenlook) plant "$p/pangenomePanels.ts" '    : twoFigures(m.refLength) === twoFigures(m.altLength))' '    : true)' ;;
  swapmember) plant "$p/pangenomeWalkForms.ts" '      members: members.map(m => m.haplotype),' "      members: members
        .map(m => m.haplotype)
        .map((h, k) =>
          k === 0 &&
          members.some(m =>
            m.items.some(i => i.change && i.change.parts.length > 1),
          )
            ? 'HG01346#1'
            : h,
        )," ;;
  keyalways)
    keyfile=$p/PangenomeMap.tsx
    [ -f "$p/pangenomeMapLooks.ts" ] && grep -qF 'LEGEND.filter(l => drawn.has(l.look))' "$p/pangenomeMapLooks.ts" && keyfile=$p/pangenomeMapLooks.ts
    plant "$keyfile" 'LEGEND.filter(l => drawn.has(l.look))' "LEGEND.filter(l => drawn.has(l.look) || l.look === 'replacement even')"
    ;;
  zeroname) plant "$p/pangenomePanels.ts" '  start === end ? start : start + 1' '  start === end ? start : start' ;;
  oneplace) plant "$p/pangenomeWalkForms.ts" '.map(i => `${i.site}:${i.words}@${i.spot.start}-${i.spot.end}`)' '.map(i => `${i.site}:${i.words}`)' ;;
  runningend) plant "$p/pangenomeWalkForms.ts" '          c.refStart - h.spot.start <= SAME_CHANGE_BP &&
          c.refEnd - h.ends.start <= SAME_CHANGE_BP &&
          h.ends.end - c.refEnd <= SAME_CHANGE_BP,' '          c.refStart - h.ends.end < STRUCTURAL_BP,' ;;
  jitter50) plant "$p/pangenomeWalkForms.ts" 'const SAME_CHANGE_BP = 500' 'const SAME_CHANGE_BP = 49' ;;
  capcliff) plant "$p/pangenomePanels.ts" 'others.length <= completeSize ? others' 'others.length < completeSize ? others' ;;
  cardalone) plant "$p/pangenomeProse.ts" '(counted[indices[0] ?? 0]?.without ?? `${first} alone`)' '`${first} alone`' ;;
  cardparts) plant "$p/pangenomeMarks.ts" 'export const ownParts = (o: Owner) =>' 'export const ownParts = (o: Owner) => [o]
export const ownDepartures = (o: Owner) =>' ;;
  twicecalled) plant "$p/pangenomeWalkForms.ts" 'return calledOver(h, p.start, p.end, window)' 'return h.covered.some(([a, b]) => a <= p.start && b >= p.end)' ;;
  leftoutrows) plant "$p/pangenomeWalkForms.ts" 'const walked = [placed, inRows].flatMap(among =>' 'const walked = [inRows, placed].slice(0, 1).flatMap(among =>' ;;
  insidepartly)
    plant "$p/pangenomePanels.ts" "  inside: leftOut.filter(l => l.why === 'inside').length," "  inside: 0,"
    plant "$p/pangenomePanels.ts" "  partly: leftOut.filter(l => l.why === 'partly').length," "  partly: leftOut.filter(l => l.why === 'partly' || l.why === 'inside').length," ;;
  *) echo "no fault $fault" >&2; exit 2 ;;
esac
echo "planted $fault in $p"
