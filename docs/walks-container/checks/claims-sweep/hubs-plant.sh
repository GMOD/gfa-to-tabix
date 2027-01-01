#!/bin/bash
# hubs-plant.sh <dir> <fault>: plants one fault in the jb2hubs website source in <dir> (src/pangenome)
#   nocaption     a graph that folds and says nothing of it: foldCaption returns nothing
#   ref98row      no haplotype left out of the reference row: chr7:73.08 Mb over 50 kb reads 98% again
#   throw         the page throws on a read wider than 30 kb
# and, each a miscount the same at every width, for hubsTruth.mjs's checks of the page's text:
#   rowmember     each row says a haplotype of none of its own is "among them"
#   rowsizes      each row's stated sizes doubled
#   rowmore       each row's "and N more changes" one more than it leaves unlisted
#   floor         the reference row's floor doubled: "No change of 2 kb or more" at 1 kb
#   ruler         each ruler tick 1 Mb on
#   widenedfrom   "changes run past {range}" names the window read, not the window asked
#   pastnocall    "changes run past {range}" wherever the reader reads on, though only a stretch without a call runs past
#   abridgedcount the abridged fold counts one more haplotype than it lists
#   abridgedgroups the abridged fold's hover counts those with a call among those with no call
#   graphfloor    the graph's caption says the rows count from twice the read's floor
#   graphfold     the graph's caption says it leaves out changes under half its threshold
#   rowsonly      the graph drawn from the placed haplotypes alone, its caption counting one more of them
#   genelength    the graph pins each gene clipped to the window, so a gene the window holds part of is
#                 labelled as whole
# and, each a row that is not exactly the haplotypes whose own changes read as its name, or a word of the map
# that the walk file does not hold:
#   moved         one haplotype of the second row drawn shown in the first
#   figure        the first row's name a figure off ("skips ~160 bp" for "skips ~260 bp")
#   allele        every change named for the window's first cited allele, whether or not its haplotypes make it
#   noplace       two rows of one name left so, without the places that tell them apart
#   rowdrawn      the map draws one row fewer than the page holds
#   rowsdrawn     the largest row with a change left undrawn
#   region        the heading names a window one base off the one read
#   liveregion    the live region speaks a window one base off the one read
#   altregion     the graph's alt text names a window one base off the one drawn
#   regionwide    "A window over 1000 kb opens in JBrowse only" where the page's limit is 500 kb
#   placewords    each change's place in a name 20 kb on from where its haplotypes make it
#   edgewords     a change running past the window's start said to end after it, and the other way
#   hoverwide     each change's hover states its least sizes halved
#   allelehover   a cited allele's hover states twice the sizes its haplotypes make
#   alleletext    the allele card says of the allele what its entry does not
#   citationyear  each allele card's citations a year later than their entries
#   namedcount    the figure's key counts one gene fewer than its labels name: "8 of 10 genes named" for 9
#   labelgene     the first label naming several genes names one that the page has not: "CG13175x, CG33964, SmF"
#   looppseudo    the graph names a gene that codes for nothing on a loop
#   loopdoubt     the graph names a gene that not each of the haplotypes read on its loop has
#   marginfloor   a change in the 1 kb the graph is cut past the window sets its haplotype apart at the rows' floor,
#                 though the graph folds one under 1 kb into the reference: 14 of FGF4's 25 dogs, and its rows withheld
#   nomargin      a change in that 1 kb leaves its haplotype in the reference row, which lights its thread as it
#                 draws the change
#   allelemoved   each cited allele's mark drawn 2 kb on from where its haplotypes make it
#   smallpieces   pieces under 50 bp on both sides never join, so a repeat's change split small vanishes
#   edgenarrow    a change past the window's edge that a second read holds whole sized as the window's read has it
#   edgebound     runs past an edge read again up to 300 kb, not the page's 75 kb, so a haplotype whose change runs
#                 148 kb past chr2:242.06 Mb's start is put in a row
#   nowalked      a run the second read joins taken as read whole though its walk stops short of 50 bp past its end
#   unloadedwhole a run inside the window over contig the read did not load (`loaded: false`) written as a change
#   gapchange     a gap in an assembly (`gap`) written as the change it would be if nothing lay in it
#   gapreference  a haplotype with a gap in the window and no change left in the first row, "No change of 50 bp or more"
#   leftoutchange contig the graph lacks written as the change its length makes: "10 kb replaced by 10 kb" on 345
#                 haplotypes at chr2:88.81 Mb, whose 10 kb there are GRCh38's own sequence
#   referencegap  a run of N in the reference written as lost: "50 kb replaced by 1 kb" on 459 at chr2:97.44 Mb
#   besidegap     a jump 1 bp from contig the graph lacks written as a change: "skips 4.6 kb" on fly's GUM_HiFi,
#                 whose contig has the 4.6 kb in the 457 kb before it
#   movedcopy     a copy the graph moved written as lost, the list of them ignored: "skips 4.9 kb, adds 4.9 kb" of
#                 217 haplotypes at HBG1 and HBG2, whose contigs have both genes in line with GRCh38
#   listnameout   one haplotype that the hosted list of moved copies names forgotten, so said to have lost what it has
#   listnamein    one that lacks 1 kb or more, and that no line names, taken for one that a line names
#   listunread    a hosted list that can't be read taken for an empty one, so that each loss stands
#   listunasked   the page asks for its rows without naming its hosted list
#   unknownalike  a stretch without a call said only where someone has a change: a haplotype with no change of its own is
#                 in the first row, "No change of 50 bp or more", and one with a change elsewhere isn't grey there
#   placecalled   a haplotype has a call at each place that others change, but over a stretch of the floor or more
#   wholeplace    a haplotype with no call over part of a place that others change grey over all of it: 37 of KIR's over
#                 112 kb, of which they are read over 98
#   listedbase    each base that differs inside a stretch of the list of moved copies grey where others have a change, so
#                 that 309 haplotypes alike at chr19:39.89 Mb make two rows
#   twicepast     what a haplotype walks twice grey past the place that others change: 30 kb for a change of 60 bp in it
#   twicebare     what it walks twice left bare in a place that holds all of it and has no call for another reason
#   changebare    a change that a stretch without a call overlaps, and so no row lists, left bare beside the grey
#   seamcalled    a call taken to cross the point at which one of a haplotype's contigs ends and the next starts
#   greyread      each row grey over the first tenth of the window too, whatever its haplotypes have there
#   nocallend     "unknown at 88,807,587–88,817,607" with an end a base too far
#   wrongplace    the second of the places that "unknown at" names 20 kb further on
#   tobase        a name goes from the ruler's places to the bp, though one figure more tells its row from the others
#   finealways    a name's places to one figure more than the ruler's where the ruler's tell its row from the others
#   nocallspots   every stretch without a call taken for one place, so that haplotypes with none over different stretches share
#                 a row
#   movedpastedge whose copy the graph moved read off the window alone, of a dataset with no hosted list: "skips 8.6 kb"
#                 of 14 of fly's 28 at chr3R:2.64-2.67 Mb, which have those 8.6 kb just past the window
#   gappedalike   a window with no row counted as if its haplotypes with a gap were alike: chr8:85.76 Mb, where each of the 13
#                 aligned has a stretch of its own that the graph lacks, drawn with nothing said
# and, a first row that says something of no one, or that is not there though someone is in it:
#   emptyfirst    the row of those with no change drawn with nobody in it, as before 27 December
#   firstgone     no such row, though a few haplotypes have no change
# and, a lane in the page's fold and in JBrowse that isn't one of a row's haplotypes over the whole window:
#   edgelane      a lane for a row that is unknown up to an edge of the window, where the lane ends or is another copy
#   lanegone      no lane for the first of the other rows
#   edgeshared    a row has no lane where its grey is drawn up to an edge, though its haplotypes have a call there
#   lanecount     a lane's heading counts one haplotype more than its row has
# and, each a first row that is not exactly the haplotypes with no change of the floor or more:
#   netonly       a run listed only where it nets or turns the floor: chr2:242.03 Mb's 8 that replace 1 kb by 58 bp in
#                 pieces each under it back in "No change of 1 kb or more"
#   samelength    a stretch replaced by one as long never listed, whatever its length
#   halffloor     a run listed where a side of it reaches half the floor: a row of those that skip 600 bp at a 1 kb floor
# and, a joined run one change of its summed sides, alike changes at one place apart where 50 bp or more lies between:
#   evenlook      every replacement drawn as the outline, its two written sizes equal or not
#   swapmember    the first member of each row whose change joins several departures swapped for HG01346#1, which has no
#                 such change at chr2:242.03 Mb
#   keyalways     the outline's key line on every map, an outline drawn or not
#   zeroname      a stretch in a row's name placed by its 0-based start
#   jitter50      alike changes at one place one item only where starts and ends lie under 50 bp apart: chr7:73.05 Mb's
#                 one skip of 28 kb, its start jittering up to 190 bp, four rows
#   oneplace      alike changes at one place one item wherever they lie: CYP2D6's 4 adding 14 kb at 42,134,095 in the
#                 row of 38 adding it 8 kb to the left, drawn at their start
#   runningend    alike changes at one place one item while each starts under 50 bp past the end of those before it,
#                 not where starts and ends lie within 500 bp: skips of two overlapping tandem copies share a row
#   capcliff      a map of exactly COMPLETE_PANEL_SIZE rows draws only the commonest 7: PGA's row that skips 38 kb hidden
# and, who has a call at a place:
#   twicecalled   a haplotype has a call wherever one of its walks covers the place, though it passes it twice:
#                 chr16:14.93 Mb's 64 that walk the window twice read as "No change of 50 bp or more" or by one copy's
#                 57 bp added
# and, rows and graph shown or withheld, each way wrong:
#   complexunplaced  the page lists a window's changes though half its haplotypes are aligned there in no row
#   complexnodes     the graph beside the message drawn where it folds to over 25 nodes
#   complexrefused   the page takes a graph its worker refuses for one it may draw
#   complexeverywhere the page withholds its rows at every window it reads
#   complexforms     the page counts a haplotype in a row wherever it is in a form, so those left out of the reference
#                    row, under minCarriers or past the rows drawn count as shown
#   complexrare      the page counts the haplotypes of forms under minCarriers as in a row
#   complexwithrows  the page says it and draws its rows beside it
#   ownwords         AMY1's own lanes say blue marks an inversion
#   rowsnodes        the page withholds its rows where the graph folds to over 25 nodes
#   rowsgraphnodes   the page withholds the graph beside rows where it folds to over 25 nodes, as before jb2hubs
#                    bc74ac87
#   complexgraph     the page draws the graph beside the message wherever it asks for one, refused or not
#   complexlit       the graph beside the message lit in its rows' colours
#   complexcut       the graph beside the message draws the haplotypes not read whole
#   complexthreads   the graph beside the message captioned with its lit threads, none lit
#   onepath          the graph beside the message drawn where its fold offers no haplotype a choice, and where it
#                    holds few
#   leavesout        the graph beside the message drawn where it holds under nine tenths of those aligned
#   pointer          the message points to Multiway synteny
#   syntenylink      a Multiway synteny link beside the message, opening lanes of the window's rows
#   laneswrong       a window over AMY1 opens lanes read off the walks beside its rows, joining one gene copy to another
# and, each a claim the page no longer makes, back:
#   sharecolumn   a share beside each row
#   rowcount      each row's hover counts its haplotypes: "N of M haplotypes"
#   headline      the live region speaks a headline share
#   allelecard    each allele card counts carriers
#   countrow      an "in no row above" row under the rows
#   groupoff      each gene row called by the group after its own
#   spokenoff     a screen reader says each row by the group after its own
#   groupname     the rows numbered from 0
#   animalcount   a row named by its animals says one more than it leaves unnamed
#   animalother   a gene row named by its row's animals less the first
#   animalhover   a gene row's hover calls it "Group 2" where the map names its animals
#   groupcite     a row's first cited allele left out of what it is called
#   graphalone    no graph asked for on a page without rows
#   linebranched  "Nothing to plot here." in place of a graph that branches
#   lineunsaid    a graph of one straight line drawn on a page without rows, and no word that there is nothing to plot
#   linedrawn     such a graph drawn beside the words
#   linefold      the words' caption leaves out changes under half the graph's threshold
#   linewithheld  the words where the rows are withheld
#   lineunknown   "Nothing to plot here." over a window some compared haplotypes are unknown in (NPHP1)
#   wrongtwice    GSTM1's page says that its changes are not listed, too
#   wrongunsaid   and one that says "Nothing draws legibly at this window." for why it has no graph
#   stripback     the line's name of the bars that pages without rows had until 29 December 2026
#   cardgone      no allele card where the window holds one
#   oldname       a row's name and hovers say "deletion" and "insertion", which nothing read off the walks shows
#   oldkey        the key says "deletion"
#   oldnocall     a row says "no call", variant calling's word, for what is unknown of its haplotypes
#   keyswap       the key says "adds" of the mark for what a haplotype skips
#   keycolour     what is shorter has the key line of what is added
# and, what stands under rows with no graph beside them, or with none that a row lights:
#   nolaunchnote  no word that the graph is not drawn where the window has no launch into JBrowse
#   nothingdraws  "Nothing draws legibly at this window." over rows
#   hintalways    "Click a row to light it in the graph" where each row has no call and no change
# and, an inversion's row held as any other:
#   inversionsize   each inversion's row named for twice the stretch it turns
#   inversionmember each row with an inversion holds the first member of the first row without one
#   stepgone        a lit row's inverted line stays on the band, as before bandage-core's threads.reversed step
#   stepfalse       the second step of each walk drawn reads the other way, so a line with no inversion is lifted
#   foldsites       the graph's key counts the sites folded again
# and, beside a drawing that failed unrefused (planted as a lost fetch), each way wrong:
#   unjudged      the rows light the graph: the hint to click one shows
#   rowswait      the rows withheld until the drawing returns
#   cutwording    the graph's error says "The graph could not be cut here.", a cause the page does not know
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
  nocaption) plant "$p/pangenomeProse.ts" 'belowBp <= 0' 'true' ;;
  ref98row) plant "$p/pangenomePanels.ts" 'const leftOut = new Set((result.leftOut ?? []).map(l => l.haplotype))' 'const leftOut = new Set<string>()' ;;
  throw) plant "$p/pangenomeWalkForms.ts" '  const asked = { start: region.start, end: region.end }' '  if (region.end - region.start > 30_000) throw new Error("planted: no read past 30 kb")
  const asked = { start: region.start, end: region.end }' ;;
  rowmember) plant "$p/PangenomeMap.tsx" '`${row.haplotype} among them`' '`NA00000#1 among them`' ;;
  rowsizes) plant "$p/pangenomePanels.ts" 'const [size, altSize] = ranges.map(r => spacedRange(...r))' 'const [size, altSize] = ranges.map(([least, most]) => spacedRange(2 * least, 2 * most))' ;;
  abridgedcount)
    if grep -qF 'only partly loaded here' "$p/PangenomeGraph.tsx"; then
      plant "$p/PangenomeGraph.tsx" '${data.abridged.length} haplotypes are only partly loaded here' '${data.abridged.length + 1} haplotypes are only partly loaded here'
    else
      plant "$p/PangenomeGraph.tsx" '{abridgedSummary(data.abridged.length)}' '{abridgedSummary(data.abridged.length + 1)}'
    fi
    ;;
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
  widenedfrom)
    if grep -qF 'past {formatRegion(answer.widenedFrom)}, so' "$p/PangenomeRegionBox.tsx"; then
      plant "$p/PangenomeRegionBox.tsx" 'past {formatRegion(answer.widenedFrom)}, so' 'past {formatRegion(answer.region)}, so'
    else
      plant "$p/PangenomeRegionBox.tsx" '{formatRegion(answer.widenedFrom)}, so the map' '{formatRegion(answer.region)}, so the map'
    fi
    ;;
  rowmore) plant "$p/pangenomePanels.ts" '  n === 1 ? '"'"', and 1 more change'"'"' : `, and ${n} more changes`' '  n === 0 ? '"'"', and 1 more change'"'"' : `, and ${n + 1} more changes`' ;;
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
  emptyfirst) plant "$p/pangenomePanels.ts" '    ...rows.filter(unchanged).map(({ haplotype, members }) => ({' "    ...(rows.some(unchanged)
      ? rows.filter(unchanged)
      : [{ haplotype: '', members: [] as string[] }]
    ).map(({ haplotype, members }) => ({" ;;
  firstgone) plant "$p/pangenomePanels.ts" '    ...rows.filter(unchanged).map(({ haplotype, members }) => ({' '    ...rows.slice(0, 0).map(({ haplotype, members }) => ({' ;;
  edgelane)
    # the edge is what the row's own haplotypes have no call over since jb2hubs' own-edge branch, and before it where the
    # row's grey is drawn
    if grep -qF 'reachesEdge(m.own ?? m, region)' "$p/pangenomeAnswer.ts"; then
      plant "$p/pangenomeAnswer.ts" 'reachesEdge(m.own ?? m, region)' 'false'
    else
      plant "$p/pangenomeAnswer.ts" '          (m.start <= region.start || m.end >= region.end),' '          false,'
    fi
    ;;
  edgeshared) plant "$p/pangenomeAnswer.ts" 'reachesEdge(m.own ?? m, region)' 'reachesEdge(m, region)' ;;
  lanecount) plant "$p/pangenomeLinks.ts" '`${alike} haplotypes`' '`${alike + 1} haplotypes`' ;;
  lanegone) plant "$p/pangenomeAnswer.ts" '    .filter(r => kept.has(r))
' '    .filter(r => kept.has(r))
    .slice(1)
' ;;
  noplace) plant "$p/pangenomePanels.ts" 'return r && repeated(held)(name)' 'return r && false && repeated(held)(name)' ;;
  rowdrawn) plant "$p/PangenomeMap.tsx" '{rows.map((row, i) => {' '{rows.slice(0, -1).map((row, i) => {' ;;
  rowsdrawn) plant "$p/pangenomePanels.ts" '  const drawn =
    others.length <= completeSize ? others : others.slice(0, size - 1)' '  const drawn = others.slice(1, size)' ;;
  liveregion) plant "$p/pangenomeProse.ts" '${title ?? formatRegion(region)}. ${said}' '${formatRegion({ ...region, end: region.end + 1 })}. ${said}' ;;
  altregion) plant "$p/PangenomeGraph.tsx" '${drawn.chrom}:${drawn.start + 1}-${drawn.end}' '${drawn.chrom}:${drawn.start + 1}-${drawn.end + 1}' ;;
  region) plant "$p/PangenomeRegionBox.tsx" "{answer.title ?? located}{' '}" "{answer.title ?? located.replace(/,(\\d{3})-/, (_, d) => \`,\${String(Number(d) + 1).padStart(3, '0')}-\`)}{' '}" ;;
  regionwide)
    plant "$p/pangenomeWindow.ts" 'A window over ${MAX_READ_BP / 1000} kb' 'A window over ${MAX_READ_BP / 500} kb' ;;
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
          ? `${wordOf(r)(m)} (${sizes.replace(/[\d.]+/, n => String(2 * Number(n)))})`
          : sizes' ;;
  alleletext) plant "$p/PangenomeRegionBox.tsx" '<strong>{a.name}.</strong> {a.about}' '<strong>{a.name}.</strong> {a.about} It is common everywhere.' ;;
  citationyear) plant "$p/PangenomeRegionBox.tsx" '              {c.label}' '              {c.label.replace(/\d{4}/, y => String(Number(y) + 1))}' ;;
  namedcount) plant "$p/pangenomeGraphLayout.worker.ts" 'const svg = figureSvg(split, placed, figure)' 'const svg = figureSvg(split, placed, figure).replace(/(\d+)(?= of \d+ genes named)/, n => String(Number(n) - 1))' ;;
  labelgene) plant "$p/pangenomeGraphLayout.worker.ts" 'const svg = figureSvg(split, placed, figure)' 'const svg = figureSvg(split, placed, figure).replace(/(>[\w-]+)(?=, [\w-]+(?:, [\w-]+)*<)/, "$1x")' ;;
  looppseudo) plant "$p/pangenomeHaplotypeGenes.ts" '.filter(gene => gene.coding.length > 0)' '' ;;
  loopdoubt) plant "$p/pangenomeGraphLayout.worker.ts" 'on.filter(gene => !gene.partial)' 'on' ;;
  marginfloor) plant "$p/pangenomeWalkForms.ts" 'touches(run, window) ? floorBp : Math.max(floorBp, FOLD_BELOW_BP)' 'floorBp' ;;
  nomargin) plant "$p/pangenomeWalkForms.ts" 'const touching = joinedRuns(departures).filter(run => touches(run, drawn))' 'const touching = joinedRuns(departures).filter(run => touches(run, window))' ;;
  allelemoved) plant "$p/pangenomePanels.ts" '      marks: r.marks,' '      marks: r.marks.map(m => (cited(r)(m) ? { ...m, start: m.start + 2000, end: m.end + 2000 } : m)),' ;;
  smallpieces)
    if grep -qF 'd.gap ?? isSmall(d)' "$p/pangenomeWalkForms.ts"; then
      plant "$p/pangenomeWalkForms.ts" '  return joinRun(structural.filter(d => d.gap ?? isSmall(d)))
    .concat(joinRun(structural.filter(d => d.gap ?? !isSmall(d))))' '  return joinRun(structural.filter(d => d.gap ?? !isSmall(d)))'
    else
      plant "$p/pangenomeWalkForms.ts" '  return joinRun(structural.filter(isSmall))
    .concat(joinRun(structural.filter(d => !isSmall(d))))' '  return joinRun(structural.filter(d => !isSmall(d)))'
    fi
    ;;
  gapchange) plant "$p/pangenomeWalkForms.ts" '  const result = placing(haplotypes, window)
  const placed = placedBy(result)
' '  for (const d of haplotypes.flatMap(h => h.departures)) {
    if (d.gap) {
      delete d.gap
      delete d.loaded
    }
  }
  const result = placing(haplotypes, window)
  const placed = placedBy(result)
' ;;
  gapreference)
    plant "$p/pangenomeComplex.ts" '    .filter(d => d.gap)' '    .filter(() => false)'
    plant "$p/pangenomeWalkForms.ts" '      noCallsIn(h, floorBp, window).concat(' '      ([] as Span[]).concat(' ;;
  leftoutchange) plant "$p/pangenomeWalkForms.ts" '  const result = placing(haplotypes, window)
  const placed = placedBy(result)
' '  for (const d of haplotypes.flatMap(h => h.departures)) {
    if (d.gap && d.altLength >= 10_000) {
      delete d.gap
      delete d.loaded
    }
  }
  const result = placing(haplotypes, window)
  const placed = placedBy(result)
' ;;
  besidegap) plant "$p/pangenomeWalkForms.ts" '  const result = placing(haplotypes, window)
  const placed = placedBy(result)
' '  for (const d of haplotypes.flatMap(h => h.departures)) {
    if (d.gap && d.altLength === 0) {
      delete d.gap
      delete d.loaded
    }
  }
  const result = placing(haplotypes, window)
  const placed = placedBy(result)
' ;;
  movedcopy) plant "$p/pangenomeWalkForms.ts" 'await withoutMovedCopies(read.haplotypes, window).catch(' 'await Promise.resolve(read.haplotypes).catch(' ;;
  listnameout) plant "$p/pangenomeMovedCopies.ts" 'return withoutMovedCopies(haplotypes, listed)' 'const said = withoutMovedCopies(haplotypes, listed)
    const one = said.findIndex((h, i) => !h.haplotype.startsWith("CHM13") && h.departures.some((d, k) => d.gap && !haplotypes[i].departures[k].gap))
    return said.map((h, i) => (i === one ? haplotypes[i] : h))' ;;
  listnamein) plant "$p/pangenomeMovedCopies.ts" 'return withoutMovedCopies(haplotypes, listed)' 'const said = withoutMovedCopies(haplotypes, listed)
    const lacks = said
      .filter(h => !h.haplotype.startsWith("CHM13"))
      .flatMap(h => h.departures.filter(d => !d.gap && d.altLength === 0 && d.refEnd - d.refStart >= 1000).map(d => ({ start: d.refStart, end: d.refEnd, copies: [], haplotypes: [h.haplotype] })))
    return withoutMovedCopies(said, lacks.slice(0, 1))' ;;
  listunread) plant "$p/pangenomeMovedCopies.ts" 'throw opts.signal?.aborted ? e : new MovedCopiesUnread(e)' 'return []' ;;
  listunasked) plant "$p/pangenomeAnswer.ts" 'readWalks(dataset, dataset.walksUrl, region, signal, hooks, readsPaths)' 'readWalks({ ...dataset, movedCopiesUrl: undefined }, dataset.walksUrl, region, signal, hooks, readsPaths)' ;;
  unknownalike) plant "$p/pangenomeWalkForms.ts" '      noCallsIn(h, floorBp, window).concat(' '      ([] as Span[]).concat(' ;;
  oldname) plant "$p/pangenomePanels.ts" '    ? `adds ${alt}`
    : alt === '"'0 bp'"'
      ? `skips ${ref}`' '    ? `${alt} insertion`
    : alt === '"'0 bp'"'
      ? `${ref} deletion`' ;;
  oldkey) plant "$p/pangenomeMapLooks.ts" "look: 'deletion', colour: 'deletion', says: 'skips' }" "look: 'deletion', colour: 'deletion', says: 'deletion' }" ;;
  oldnocall) plant "$p/pangenomePanels.ts" "  uncalled: 'unknown'," "  uncalled: 'no call'," ;;
  keyswap) plant "$p/pangenomeMapLooks.ts" "look: 'deletion', colour: 'deletion', says: 'skips' }," "look: 'deletion', colour: 'deletion', says: 'adds' }," ;;
  keycolour) plant "$p/pangenomeMapLooks.ts" "look: 'replacement loss', colour: 'deletion'" "look: 'replacement loss', colour: 'insertion'" ;;
  placecalled) plant "$p/pangenomeWalkForms.ts" '
          .flatMap(p => noCallsAt(h, p, window)),' '
          .slice(0, 0),' ;;
  wholeplace) plant "$p/pangenomeWalkForms.ts" '
          .flatMap(p => noCallsAt(h, p, window)),' ',' ;;
  listedbase) plant "$p/pangenomeWalkForms.ts" '        gaps.some(at => at >= d.refStart && at <= d.refEnd),' '        true,' ;;
  twicebare) plant "$p/pangenomeWalkForms.ts" '        .filter(([start, end]) => overlaps({ start, end }, place))' '        .filter(
          ([start, end]) =>
            overlaps({ start, end }, place) &&
            !(start >= place.start && end <= place.end && start > window.start && end < window.end),
        )' ;;
  twicepast) plant "$p/pangenomeWalkForms.ts" '          start: Math.max(start, place.start),
          end: Math.min(end, place.end),' '          start: Math.max(start, window.start),
          end: Math.min(end, window.end),' ;;
  changebare) plant "$p/pangenomeWalkForms.ts" '  return bare.length > 0 ? uncalledOver(drawn.concat(bare), changes) : drawn' '  return drawn' ;;
  seamcalled) plant "$p/pangenomeWalkForms.ts" '            covered.some(([, end]) => end === at),' '            false,' ;;
  greyread) plant "$p/pangenomePanels.ts" '      marks: r.marks,' "      marks: r.marks.concat({
        kind: 'uncalled' as const,
        site: -1,
        start: window.start,
        end: window.start + Math.round((window.end - window.start) / 10),
      })," ;;
  wrongplace) plant "$p/pangenomePanels.ts" 'new Set(marks.map(m => placeOf(m, at)))' 'new Set(marks.map((m, i) => placeOf(i === 1 ? { ...m, start: m.start + 20_000, end: m.end + 20_000 } : m, at)))' ;;
  tobase) plant "$p/pangenomePanels.ts" '
    placed(megabases(digits + 1)),' '' ;;
  finealways) plant "$p/pangenomePanels.ts" 'const onRuler = placed(megabases(digits))' 'const onRuler = placed(megabases(digits + 1))' ;;
  nocallend) plant "$p/pangenomePanels.ts" '...(at === basePairs ? [m.end] : [])' '...(at === basePairs ? [m.end + 1] : [])' ;;
  nocallspots) plant "$p/pangenomeWalkForms.ts" 'uncalled.flat().map(u => ({ of: u, span: u, key: NO_CALL })),
    floorBp,' 'uncalled.flat().map(u => ({ of: u, span: u, key: NO_CALL })),
    Infinity,' ;;
  pastnocall) plant "$p/pangenomeWalkForms.ts" 'changesRunPast: haplotypes.some(h =>
          joinedRuns(h.departures).some(runsPast),
        ),' 'changesRunPast: true,' ;;
  nolaunchnote) plant "$p/PangenomeRegionBox.tsx" 'asked: open !== undefined || !panel,' 'asked: true,' ;;
  nothingdraws) plant "$p/PangenomeRegionBox.tsx" '          !panel && <p className="ui-hint">' '          <p className="ui-hint">' ;;
  hintalways) plant "$p/PangenomeMap.tsx" 'hint={pickable ? hint : undefined}' 'hint={hint}' ;;
  movedpastedge) plant "$p/pangenomeMovedCopies.ts" '    const moved = await Promise.all(near.map(movedAt))' '    const moved = near.map(c => new Map(haplotypes.map(h => [h.haplotype, movedPieces(h.departures, c)])))' ;;
  gappedalike) plant "$p/pangenomeAnswer.ts" 'members: f.members.filter(h => !gapped.has(h)),' 'members: f.members,' ;;
  referencegap) plant "$p/pangenomeWalkForms.ts" 'await referenceGapsIn(walks, region.chrom, signal)' '[] as [number, number][]' ;;
  edgenarrow) plant "$p/pangenomeWalkForms.ts" '          run: w,' '          run,' ;;
  edgebound) plant "$p/pangenomeWalkForms.ts" 'export const EDGE_READ_BP = MAX_DETAIL_WINDOW_BP / 2' 'export const EDGE_READ_BP = MAX_DETAIL_WINDOW_BP * 2' ;;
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
  runningend) plant "$p/pangenomeWalkForms.ts" '        span.start - a.spot.start <= slack &&
        span.end - a.leastEnd <= slack &&
        a.spot.end - span.end <= slack,' '        span.start - a.spot.end < STRUCTURAL_BP,' ;;
  jitter50) plant "$p/pangenomeWalkForms.ts" 'const SAME_CHANGE_BP = 500' 'const SAME_CHANGE_BP = 49' ;;
  capcliff) plant "$p/pangenomePanels.ts" 'others.length <= completeSize ? others' 'others.length < completeSize ? others' ;;
  twicecalled) plant "$p/pangenomeWalkForms.ts" '        .filter(([start, end]) => overlaps({ start, end }, place))' '        .filter(() => false)' ;;
  complexunplaced) plant "$p/pangenomeComplex.ts" 'export const UNPLACED_SHARE = 0.1' 'export const UNPLACED_SHARE = 1.1' ;;
  complexnodes) plant "$p/pangenomeComplex.ts" '(tooManyNodesAlone(nodes) || branches === false || leavesOutMany)' '(branches === false || leavesOutMany)' ;;
  complexrefused) plant "$p/pangenomeComplex.ts" "  error instanceof Error && 'regionTooLarge' in error" '  false' ;;
  complexeverywhere) plant "$p/pangenomeComplex.ts" '        rows.flatMap(r => r.members),' '        [],' ;;
  complexforms) plant "$p/pangenomeAnswer.ts" '      panel?.rows ??
        forms.forms.map(f => ({
          members: f.members.filter(h => !gapped.has(h)),
        })),' '      forms.forms,' ;;
  complexrare) plant "$p/pangenomeAnswer.ts" '      panel?.rows ??
        forms.forms.map(f => ({
          members: f.members.filter(h => !gapped.has(h)),
        })),' '      (panel?.rows ?? forms.forms).concat(forms.forms.filter(f => f.members.length < forms.minCarriers)),' ;;
  complexwithrows)
    plant "$p/PangenomeRegionBox.tsx" '  const panel = unplaced ? undefined : reading?.panel' '  const panel = reading?.panel'
    # a page with lanes of a locus' own draws them after the graph
    after='          {shows.graph && graph}
'
    own='          {fold?.withoutRows && lanes}
'
    ! grep -qF 'fold?.withoutRows && lanes' "$p/PangenomeRegionBox.tsx" || after+=$own
    plant "$p/PangenomeRegionBox.tsx" "$after"'        </>
      ) : (' "$after"'        </>
      ) : null}
      {(' ;;
  ownwords) plant "$p/pangenomeLoci.ts" 'Blue does not prove an inversion, and its absence does not rule one out' 'Blue marks an inversion' ;;
  rowsnodes) plant "$p/pangenomeComplex.ts" '    rows: !unplaced,' '    rows: !unplaced && !tooManyNodesAlone(nodes),' ;;
  rowsgraphnodes) plant "$p/pangenomeComplex.ts" '    !graphRefused(error) &&
    !(' '    !graphRefused(error) &&
    !tooManyNodesAlone(nodes) &&
    !(' ;;
  complexgraph) plant "$p/pangenomeComplex.ts" '    !graphRefused(error) &&
    !(' '    true ||
    !(' ;;
  complexlit) plant "$p/PangenomeRegionBox.tsx" 'lit: panel && lit ? litRows(panel, lit, focused !== undefined) : [],' 'lit: reading?.panel ? litRows(reading.panel, graphRow(reading.panel, region.chrom), false) : [],' ;;
  onepath)
    plant "$p/pangenomeComplex.ts" '(tooManyNodesAlone(nodes) || branches === false || leavesOutMany)' '(tooManyNodesAlone(nodes))'
    plant "$p/PangenomeRegionBox.tsx" '  const asksTooFew =
    unplaced &&' '  const asksTooFew =
    false &&' ;;
  leavesout)
    plant "$p/PangenomeRegionBox.tsx" '  const asksTooFew =
    unplaced &&' '  const asksTooFew =
    false &&'
    plant "$p/PangenomeRegionBox.tsx" '      asksTooFew ||
      (unplaced &&' '      false &&
      (unplaced &&'
    # SMN has no launch, and from jb2hubs 26623ec5 a window with none draws no graph at all: drawn here regardless
    # (`walksUrl` is `source` where a page's graph has a walk file of its own)
    for walks in walksUrl source; do
      ! grep -qF "$walks && open && !asksTooFew" "$p/PangenomeRegionBox.tsx" ||
        plant "$p/PangenomeRegionBox.tsx" "$walks && open && !asksTooFew" "$walks && !asksTooFew"
    done
    ;;
  laneswrong) plant "$p/pangenomeLinks.ts" 'l.walkLanesWrong &&' 'false &&' ;;
  pointer) plant "$p/pangenomeComplex.ts" "export const NOT_LISTED = 'Changes here are not listed.'" "export const NOT_LISTED = 'Changes here are not listed. Open Multiway synteny above.'" ;;
  syntenylink)
    # a page with lanes of a locus' own links to them alone
    if grep -qF 'unplaced && !own' "$p/PangenomeRegionBox.tsx"; then
      plant "$p/PangenomeRegionBox.tsx" '    unplaced && !own
      ? undefined' '    unplaced && !own
      ? lanesLaunch(dataset, answer, undefined)'
    elif grep -qF 'unplaced && !locusLanesOf(dataset, answer)' "$p/PangenomeRegionBox.tsx"; then
      plant "$p/PangenomeRegionBox.tsx" '    unplaced && !locusLanesOf(dataset, answer)
      ? undefined' '    unplaced && !locusLanesOf(dataset, answer)
      ? lanesLaunch(dataset, answer, undefined)'
    else
      plant "$p/PangenomeRegionBox.tsx" '  const lanesUrl = unplaced
    ? undefined
    :' '  const lanesUrl = unplaced
    ? lanesLaunch(dataset, answer, undefined)
    :'
    fi ;;
  complexcut) plant "$p/PangenomeRegionBox.tsx" ': readWhole(reading.matrixRows, reading.notReadWhole)' ': readWhole(reading.matrixRows, [])' ;;
  complexthreads) plant "$p/pangenomeProse.ts" 'threadsShare && lit.length > 0 && THREADS_CAPTION' 'threadsShare && THREADS_CAPTION' ;;
  countrow) plant "$p/PangenomeMap.tsx" '        {rows.map((row, i) => {' '        <div className="ui-lane ui-lane-rest"><span className="ui-lane-name">in no row above</span></div>
        {rows.map((row, i) => {' ;;
  groupoff)
    if grep -qF 'const place = mapped.findIndex(' "$p/pangenomeAnswer.ts"; then
      plant "$p/pangenomeAnswer.ts" 'const place = mapped.findIndex(' 'const place = 1 + mapped.findIndex('
    else
      plant "$p/pangenomeAnswer.ts" 'group: groupName(
        mapped.findIndex(' 'group: groupName(
        1 + mapped.findIndex('
    fi
    ;;
  spokenoff) plant "$p/PangenomeMap.tsx" 'const spoken = `${groupName(place' 'const spoken = `${groupName(place + 1' ;;
  animalcount) plant "$p/pangenomeMemberNames.ts" 'const more = names.length - NAMED' 'const more = names.length - NAMED + 1' ;;
  animalother) plant "$p/pangenomeAnswer.ts" 'const members = rowMembers(dataset, r.members)' 'const members = rowMembers(dataset, r.members.slice(1))' ;;
  animalhover) plant "$p/pangenomeAnswer.ts" 'place: groupName(place, [], members)' 'place: groupName(place)' ;;
  groupcite) plant "$p/pangenomeProse.ts" 'cited.join(' 'cited.slice(1).join(' ;;
  groupname) plant "$p/pangenomeProse.ts" 'Group ${place + 1}' 'Group ${place}' ;;
  linebranched) plant "$p/pangenomeComplex.ts" 'drawing?.branches === false' 'drawing !== undefined' ;;
  lineunsaid) plant "$p/pangenomeComplex.ts" 'drawing?.branches === false' 'drawing === undefined' ;;
  linedrawn) plant "$p/PangenomeRegionBox.tsx" '          {isUnread(region) && open && (' '          {line && (
            <PangenomeGraph region={region} drawing={drawing} layout={layout} called={[]} notReadWhole={[]} listed mayBeLine={false} onLayout={setLayout} onExpand={() => {}} />
          )}
          {isUnread(region) && open && (' ;;
  linefold) plant "$p/pangenomeProse.ts" '`Changes under ${bp(belowBp)} are left out.`' '`Changes under ${bp(belowBp / 2)} are left out.`' ;;
  linewithheld) plant "$p/pangenomeComplex.ts" "export const NOT_LISTED = 'Changes here are not listed.'" "export const NOT_LISTED = 'Nothing to plot here.'" ;;
  lineunknown) plant "$p/PangenomeRegionBox.tsx" '        unknown > 0 ? SOME_UNKNOWN : NOTHING_TO_PLOT,' '        NOTHING_TO_PLOT,' ;;
  graphalone) plant "$p/PangenomeRegionBox.tsx" '    reading && requested &&' '    reading && panel && requested &&' ;;
  stripback) plant "$p/PangenomeRegionBox.tsx" '          {isUnread(region) && open && (' '          {!panel && (
            <div className="ui-lanes">
              <div className="ui-lane">
                <span className="ui-lane-name">
                  {`Haplotypes that differ from ${referenceLabel}`}
                </span>
              </div>
            </div>
          )}
          {isUnread(region) && open && (' ;;
  wrongtwice) plant "$p/PangenomeRegionBox.tsx" 'shows.note && !fold?.alone && !answer.wrongGraph && (' 'shows.note && !fold?.alone && (' ;;
  wrongunsaid) plant "$p/pangenomeComplex.ts" 'wrongCopy || wrongGraph ? WRONG_COPY' 'wrongCopy ? WRONG_COPY' ;;
  cardgone) plant "$p/PangenomeRegionBox.tsx" '          <KnownAlleles alleles={answer.alleles} />' '          {false && <KnownAlleles alleles={answer.alleles} />}' ;;
  unjudged)
    plant "$p/PangenomeRegionBox.tsx" '  const graphShown =
    shows.graph && drawing.data !== undefined && !drawing.failed' '  const graphShown = shows.graph'
    plant "$p/PangenomeRegionBox.tsx" 'row.members.some(h => drawing.data?.held.includes(h))' 'row.members.length > 0'
    plant "$p/pangenomeGraphLayout.ts" 'draw(haplotypes).catch((e: unknown) => {' "Promise.reject(new Error('planted: a lost fetch')).catch((e: unknown) => {" ;;
  rowswait)
    plant "$p/PangenomeRegionBox.tsx" '          {panel && (' '          {panel && !drawing.failed && ('
    plant "$p/pangenomeGraphLayout.ts" 'draw(haplotypes).catch((e: unknown) => {' "Promise.reject(new Error('planted: a lost fetch')).catch((e: unknown) => {" ;;
  cutwording)
    plant "$p/PangenomeGraph.tsx" "'The graph failed to draw.'" "'The graph could not be cut here.'"
    plant "$p/pangenomeGraphLayout.ts" 'draw(haplotypes).catch((e: unknown) => {' "Promise.reject(new Error('planted: a lost fetch')).catch((e: unknown) => {" ;;
  sharecolumn) plant "$p/PangenomeMap.tsx" '          )
        })}
      </span>
    </>' '          )
        })}
      </span>
      <span className="ui-lane-share">{row.members.length}%</span>
    </>' ;;
  rowcount) plant "$p/PangenomeMap.tsx" '    `${row.haplotype} among them`,' '    `${row.members.length} of ${row.members.length} haplotypes`,
    `${row.haplotype} among them`,' ;;
  headline) plant "$p/pangenomeProse.ts" "const said = formsError ? formsErrorNote(formsError) : ''" "const said = formsError ? formsErrorNote(formsError) : '50% of haplotypes here have no change of 1 kb or more.'" ;;
  allelecard) plant "$p/PangenomeRegionBox.tsx" "<strong>{a.name}.</strong> {a.about}{' '}" "<strong>{a.name}.</strong> {a.about} Here, {a.name}: 1 of the 2 haplotypes (50%).{' '}" ;;
  stepgone) plant "$p/pangenomeGraphLayout.worker.ts" "reversed: 'step'" "reversed: 'heads'" ;;
  stepfalse)
    plant "$p/pangenomeWalkCut.ts" '    const at = visitsOf[r]!
' '    const at = visitsOf[r]!
    if (at.length > 2 && at[1]! >= 0) reversed[at[1]!] = 1 - reversed[at[1]!]!
'
    plant "$p/pangenomeWalkCut.ts" 'paths.every((path, r) => path === graph.paths![r])' 'false' ;;
  foldsites) plant "$p/pangenomeGraphLayout.worker.ts" 'counts: false' 'counts: true' ;;
  inversionsize) plant "$p/pangenomeWalkForms.ts" 'inversionName(c.refEnd - c.refStart, twoFigures)' 'inversionName(2 * (c.refEnd - c.refStart), twoFigures)' ;;
  inversionmember) plant "$p/pangenomePanels.ts" '      members: r.members,' "      members: r.marks.some(m => m.kind === 'inversion')
        ? r.members.concat(
            (
              drawn.find(o => !o.marks.some(m => m.kind === 'inversion'))
                ?.members ?? []
            ).slice(0, 1),
          )
        : r.members," ;;
  *) echo "no fault $fault" >&2; exit 2 ;;
esac
echo "planted $fault in $p"
