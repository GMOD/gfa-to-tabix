---
name: claims-sweep-jb2hubs-strings-listed
description: The claims sweep never lists jb2hubs' printed strings (hubRoute, claims-sweep.mjs:548-584, calls no listStrings) and reads only headline() of the page's prose; render the map, region box and spoken text, list every string in templates.tsv with its truth check or "consistency-only", and fail the gate on an unlisted string or a number held only for consistency.
metadata:
  repo: gfa-to-tabix
---

# jb2hubs' strings go through the template rule

Unchecked today, from the 7 December reliability review: the row tooltip
(`PangenomeMap.tsx:182-188`), the count columns ("other combinations", "N with
no call here"), `readingSentence` (`pangenomeProse.ts:184-230`), `carriersHere`
(`:256-299`), the graph hover "{hap}: N steps, X not loaded"
(`PangenomeGraph.tsx:28`), and hovers of inversions, duplications and shifts
(`hubs.mjs` holds only sided kinds). The template file then is the generated
inventory: each row names its truth check, and a number template with none
fails the gate.
