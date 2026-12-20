# ADR 0021: Walk format 8 keeps its fixed tiles, its walk-row order and a row per piece

- **Status:** accepted, 2026-12-19
- **Decides:** that three proposals drawn from graph theory do not change
  walk format 8: tile boundaries placed where few haplotypes are mid-detour,
  walk rows ordered by haplotype similarity, and a GBWT-style run-length
  encoding of haplotypes. Each would be a format change; none beats
  shipping unchanged
- **Reviewed by:** three Fable reviews, of format fit, of need against
  shipping unchanged, and of what a viewer would draw falsely, each with
  its criteria written first. No new measurement was taken; the evidence
  is the repo's own
- **Applies** [ADR 0016](0016-format-8-is-frozen.md)'s freeze: no issues-log
  entry from a user or a consumer of a hosted file asks for any of them

## Variable tile boundaries

- **The proposal:** the departure rows a tile carries are the walk edges
  that cross its boundaries. Put boundaries where few haplotypes are
  mid-detour, such as between snarls, and tiles carry fewer
- **What blocks it:** pieces are filed under fixed tiles (C116), a
  tile's name is a multiple of `tile` (the
  [unit table](../walks-format.md)), a tile's pieces start in
  `[name, name + tile)` (C127), and departure bins are `tile × 8^L` (C43).
  The writer cuts tiles in `src/walks.rs` (`Chunks::new`)
- **The smallest change:** a tile's name becomes its start at any offset,
  and C127 becomes `[name, next tile's name)`. `tile:i:` stays as the bin
  unit. graph-walks finds tiles by extent (C145), but also adds `tile` to a
  tile's start, so it would change too
- **Why not:** on Minigraph-Cactus a 64 kb window's departures are one
  request, 84 KB at p95 and 132 KB at most ([ADR 0009](0009-departure-records.md#evidence)).
  On pggb chrY, 98,965 of the densest window's 104,479 records have an end
  on a node the reference passes more than once (ADR 0009). Those come
  from contigs hopping between repeat copies, which no boundary removes

## Walk rows ordered by similarity

- **The proposal:** order a tile's `walk` rows so that haplotypes taking the
  same routes sit together, as a PBWT orders them, for deflate to find
  longer matches
- **What blocks it:** C125 fixes the order as `path` in bytes, then
  `fragStart`, `hapOffset` and `piece`, "so the first walk to take a route
  is the same for any reader". graph-walks counts a piece on the first
  walk holding it and, when no walk names the assembly, anchors the view
  on the first walk (`src/walkRows.ts`), so a new order moves counts and anchors unless it
  has a total tie-break
- **The smallest change:** C125's order sentence replaced by the new order,
  with its tie-break
- **Why not:** deflate already packs a tile 8.1-8.3x at 464 haplotypes
  ([scale past 464](../placement/scale-past-464.md)). At 5,000 haplotypes
  1,750 of the file's 1,885 MB are detail units, which row order does not
  reach. A recompression of one hosted tile with its rows reordered would
  settle the gain without a writer change; it was not run

## GBWT-style run-length encoding

- **The proposal:** store haplotypes as a GBWT does, so the file grows far
  more slowly than their number
  ([comparison](../comparison.md#growth-with-the-number-of-haplotypes-walk-files-grow-about-in-step-with-them-gbz-base-more-slowly))
- **What blocks it:** one `walk` row per piece of every line (C147), the
  order of a tile's rows and a `walk` row that decodes alone whatever
  the order of the others (C59), and a row kind the page does not
  give is not format 8 (C49). A later-addition unit (C123) could hold
  the encoding, but tiles must still hold every piece, so it would add
  bytes. It is a new format
- **Why not:**
  - the growth is writer policy. With abridging off, chr22's file grows
    as N^0.63 from 464 to 5,000 haplotypes; the default N^1.46 comes from
    abridge budgets fixed in steps and bytes per tile
    ([scale past 464](../placement/scale-past-464.md)). Budgets that grow
    with the haplotype count, decided 2026-11-21, keep the file at 539 MB
    against 1.89 GB at 5,000, with no format change
    (`agent-docs/todo/abridge-budgets-grow-with-haplotypes.md`)
  - `path`, `fragStart` and `hapOffset` are per haplotype per tile, so
    naming each haplotype stays linear in any encoding, as
    gbz-haplotype-index is beside gbz-base
  - a GBWT gives a haplotype's identity at a node by its rank among the
    visits, which depends on a shared order of the node's predecessors. A
    reader that orders them differently draws one haplotype's line on
    another's route with every mark plausible. It also stores no pass for
    a step on a repeated node, which C25 requires the file to state so
    that a reader never chooses one
  - no cohort past 464 real haplotypes has been measured

## Consequences

- Format 8 is unchanged
- The walk file's growth past 464 haplotypes is the abridge-budgets todo
- A reopening of any of the three needs an issues-log entry from a user or
  a hosted file's consumer, per ADR 0016, and starts from this record
