---
name: jb2hubs-forms-naming
description: jb2hubs' walk pages name a change by 0 bp on a side, as @gmod/gfa-tabix does, but its callset-sourced pages still keep their own changeKind with 50 bp sides and a sidecar that rounds each change to two figures, so they cannot tell 0 own bp from 446.
metadata:
  repo: jb2hubs
---

# Callset pages and the naming rule

The naming rule: a deletion only at 0 bp of the haplotype's own, an insertion
only at 0 bp of the reference, anything else a replacement with both sizes.
jb2hubs reads walk files with @gmod/gfa-tabix ^13.4.1, and its walk pages
follow the rule (`sidedName`, `pangenomePanels.ts:117-126`).

Callset-sourced pages do not:

- `changeKind` (`website/src/pangenome/pangenomeSvStates.ts:50`) calls a state
  an insertion where its REF is under the structural floor and a deletion
  where it leaves under the floor, and `pairShifts` (`:242`) pairs a deletion
  and an insertion of one size as a shift
- the sidecar rounds each state's change to two figures, so 18,446 bp to 1 bp
  reads as -18,000 and leaves 446; exact lengths in the sidecar mean a
  sidecar format change and a rebuild
- `agent-docs/reference/PANGENOME_PAGES.md` (around lines 276-285) documents
  the shift and 50 bp rules
