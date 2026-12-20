# ADR 0020: Giant components are not cut, and the index does not file by community

- **Status:** accepted, 2026-12-19
- **Decides:** that the anchored layout does not split a component over
  `--max-component` by cutting links, by community detection such as
  Louvain or Leiden, or by any other partition of the graph. Such a
  component keeps its own coordinates and is drawn as stubs, as
  [ADR 0005](0005-giant-components.md) decides
- **Measured by:** HPRC release 2's pggb chrY
  (`20251014_hprc25272.p98-k311.chrY.gfa.zst`) and chr22
  (`20251014_hprc25272.p98-k311.chr22.gfa.zst`), on GRCh38 with its
  `_random` contigs. [docs/giant-cut/](../giant-cut/) has the program and
  every component's row
- **Reviewed by:** three Fable reviews, of format fit, of need against
  shipping unchanged, and of what a viewer would draw falsely

## Context

- [gfaidx](https://github.com/fawaz-dabbaghieh/gfaidx) groups a graph's
  S and L lines into communities of linked nodes, which its README says
  Louvain community detection finds, and stores each community as one
  gzip member, with the links between communities in one more member
  ([comparison details](../comparison-details.md))
- The anchored layout files a node off the reference under the span from
  its component's first to its last link to the reference. A component of
  more than `--max-component` nodes, default 10,000, keeps its own
  coordinates (ADR 0005). On pggb chrY three components, 3.74 M nodes,
  are moved; on pggb chr22 four, 2.53 M
- The proposal: such a component is wide because a few long links join
  pieces that each attach to the reference in one place. Cut those links,
  and each piece could be filed under its own narrow span and drawn whole

## Decision

- The layout cuts no component, and the index gets no filing by community
- `--max-component` stays the only rule for a component too large to draw
- A reference-free mode, for assembly graphs or node-centred queries, is
  left to gfaidx, to which [the comparison](../comparison.md) refers
  readers

## Evidence

The program follows `src/anchor.rs` and reproduces ADR 0005's moved
components: 3 on chrY of 3,506,022, 202,687 and 31,798 nodes, as the tool
lists them ([index details](../index-details.md#giant-components---max-component-filed-under-their-own-coordinates)),
and 4 on chr22 of 2,484,325, 18,152, 13,348 and 10,551, the 2.53 M ADR
0005 gives.

**The cut.** Each node off the reference that links to it is labelled with
the median position of the reference nodes it links to. Every other node
takes the label of its nearest labelled node, by one breadth-first search
inside the component from all labelled nodes, queued in order of
position and then id; a tie goes to whichever the search reaches first.
A link is cut when its two ends' labels lie more than D apart or on
different sequences. A piece is drawable when it has at most 10,000 nodes
and spans at most 1 Mb of one sequence.

| graph | D | links cut | largest piece, nodes | giant nodes drawable |
|---|---|---|---|---|
| pggb chrY | 10 kb | 7,257 | 3,503,414 | 0.15% |
| pggb chrY | 100 kb | 8 | 3,504,843 | 0.06% |
| pggb chrY | 1 Mb | 6 | 3,504,843 | 0.03% |
| pggb chr22 | 10 kb | 58,499 | 513,706 | 11.8% |
| pggb chr22 | 100 kb | 31,840 | 555,439 | 8.3% |
| pggb chr22 | 1 Mb | 21,112 | 555,439 | 4.4% |

- **A giant is giant in one place.** 274 of the chrY giant's 275
  reference nodes lie in 26.640-26.673 Mb, at the near edge of the Yq12
  gap. One at 56.82 Mb makes its 30 Mb span. Cutting 2 links narrows the
  span to 32 kb and leaves 3.5 M nodes in one piece
- **chr22's giant** links to 6,968 reference nodes, 95% of those on chr22
  in 10.5-12.9 Mb beside the centromere, and to four `_random` contigs.
  Its cut pieces stay giant: 88-96% of chr22's giant nodes are still in
  pieces over 10,000 nodes, and one piece of 423,486 nodes hangs from a
  single link to a `_random` contig
- **No cut can do it for many of them.** A piece splits into attached
  pieces of at most 10,000 nodes only if it has at least one link to the
  reference per 10,000 nodes. 29-34% of chr22's giant nodes and 3.5% of
  chrY's are in pieces with fewer
- **The method is not a minimum cut and not Leiden.** It answers the
  proposal's own premise, that a few long links make a component wide.
  The pieces left are narrow already, so what remains is a split by node
  count of a tangle under one place, with nowhere on the reference to
  file the parts apart

**What a cut would draw falsely**, from the review of the plugin and
graph-walks:

- An end of a cut link would be drawn as a stub whose hover says
  "End of a component too large to draw here"
  (jbrowse-plugin-graphgenomeviewer `HoverTooltip.tsx`), which would be
  false of a piece drawn elsewhere
- A piece hanging from the second pass of a repeated reference node would
  be filed, and drawn, at the first pass, since the index gives such a
  node its first pass ([index details](../index-details.md#wide-intervals-rows-read-by-every-overlapping-query)).
  Today the component is a stub and claims no position
- Louvain and Leiden depend on a seed and on node order, so the index's
  bytes would no longer depend only on the GFA and the options

## Consequences

- pggb's giant components stay stubs. Drawing one waits on a graph that
  needs it, through
  `agent-docs/ideas/waiting-on-someone-else/expand-moved-component-stubs.md`
- A proposal to file the graph by structure starts from this measurement
- Minigraph-Cactus graphs were not measured. Their largest moved component
  on chr22 already spans 60 kb (ADR 0005), so a cut has no span to narrow

## Alternatives rejected

- **Cut links between distant labels:** measured above; 0.03-12% of giant
  nodes become drawable
- **Leiden weighted by reference distance:** not run. Its pieces could be
  no narrower than the cut's, which are narrow already, and it adds a
  seed to the bytes
- **A balanced split by node count:** the parts of a tangle under one
  place have no separate reference interval to be filed under, so a
  reader would be given positions that are not the graph's
- **File the whole index by community, as gfaidx does:** a window query
  would read every member its region touches plus the member of links
  between communities, which gfaidx reads whole for every region
  ([comparison details](../comparison-details.md)), against one Tabix
  query now; and gfaidx already serves graphs with no reference
