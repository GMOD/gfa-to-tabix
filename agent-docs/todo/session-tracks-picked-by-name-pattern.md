---
name: session-tracks-picked-by-name-pattern
description: The graph display reads genes and repeats from whichever session track's name looks like genes or repeats, a cross-track reach by a name pattern; an explicit declared source would replace the guess
metadata:
  repo: jbrowse-plugin-graphgenomeviewer
---

# The graph reads other session tracks, chosen by a name pattern

- **What it does today.** The display reads three kinds of annotation from tracks in the user's session, through `trackFeatures` in `src/GraphGenomeView/pane/loadActions.ts`:
  - **genes**, outlined on the reference's nodes by reference coordinate. `pickGeneTrack` (`genes/geneFeatures.ts`) takes the first track on the assembly whose adapter can carry genes and whose name matches `gene|refseq|gencode|ensembl|annotation`;
  - **tandem repeat arrays**, which name the bubbles over them. `pickRepeatTrack` (`repeats/repeatFeatures.ts`) matches `repeat|tandem|str|vntr|trf|trgt|vamos|expansion|microsat`;
  - **a haplotype's own genes**, for a node the reference lacks, from a session track on that haplotype's assembly.
- A saved pick (`geneTrackId`, `repeatTrackId`) overrides the guess. A result lands only while its track is still the chosen one.
- **Why it is filed.** The owner, 29 November: cross-track interactions are tricky and not something JBrowse generally does, and they had not known the graph worked this way. Two of the three format reviews of repeat names called `pickGeneTrack`'s name guess the weak point.
- **What can go wrong:** a track named for something else matches the pattern, or the right track does not; two sessions with different track lists draw different pictures of one locus; a renamed track changes the drawing.
- **Direction, not decided:** a declared source, a slot on the graph track's own config naming the gene annotation (a file location or sub-adapter, read in the worker, as `samplesTsvLocation` and `GetGraphReads` are), with the session-track pick kept only as an explicit user choice in the menu and no guess by name. The hosted configs would name their gene file.
- Settle it together with where repeat names come from (`name-off-reference-sequence.md`), since both are a second source for the graph track.
