---
name: graph-walks-grouping-unread
description: Since the plugin removed its forms track in 12.0.0 (13 December), nothing shown to a user reads @gmod/gfa-tabix's own grouping (structuralForms' states, rare fold, `other`, form labels); jb2hubs reads only its placement and floor. The grouping goes at the next major that is needed anyway, with joinDepartures exported so jb2hubs drops its copy.
metadata:
  repo: graph-walks, jb2hubs
---

# The library's grouping has no reader

Decided 13 December after an audit and a criteria-first Fable review: jb2hubs'
walk-page rows (a row is the haplotypes whose own changes read identically,
`pangenomeWalkForms.ts` `writtenForms`) are the one grouping shown, held to
the raw VCF through the departures they are made from
(`../reference/claims-sweep.md`); every other grouping goes,
and nothing is promoted into the library on the way.

- The plugin's forms track (`GfaWalksFormsAdapter`), the grouping's only
  drawn reader, is removed in jbrowse-plugin-graphgenomeviewer 12.0.0, with a
  stub so a saved session naming it loads
- What jb2hubs still takes from `structuralForms`: the placed haplotypes,
  `floorBp`, `minCarriers`, `unplaced` and `pastEdge`; beside it
  `calledOver`, `markTag`, `sizeTag`, `autoFloor` and `STRUCTURAL_BP`.
  Placement itself rests on the sites and edge states computed first
  (`structuralForms.ts`, through `isPlaced`), so those stay
- What has no reader: the per-site carriers and rare fold after `placed`,
  `other`, `formTag`, `describeForm`, `formStateAt`, the `agrees*` family,
  `formsCheck.ts` and the validation section of `docs/structural-forms.md`.
  The open faults of that code (which rare states stand depends on which
  haplotypes are left over; a change split by kind lands in `~`; two forms
  either side of a rounding boundary print one tag; "ref" for a form with no
  decided site) are in git history under `todo/structural-forms-*` and
  `todo/forms-track-truth-audit.md`, and fall with it
- jb2hubs keeps its own copy of the join rule (`joinedRuns`), since
  `joinDepartures` is not exported from `index.ts` and its runs do not carry
  their parts: export it with each run's departures and the copy goes
- Not a release of its own: removing exports is a major, and every reader
  would re-release for code no page shows. Do it in the next major that is
  needed anyway, and put no new work into the grouping meanwhile
- Consumers to move then: jb2hubs (`website/src/pangenome`,
  `pangenome-config/checkForms`), the claims sweep's `cases.mjs`, `hubs.mjs`
  and `hubsTruth.mjs`, `docs/departures` scripts
