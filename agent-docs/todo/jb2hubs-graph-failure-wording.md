---
name: jb2hubs-graph-failure-wording
description: The pangenome page's graph frame says "The graph could not be cut here." for every failed drawing that is not a timeout, a lost fetch included, which states a cause the page does not know. Found by the claims sweep's gate of 15 December.
metadata:
  repo: jb2hubs
---

# The graph frame names a cause it does not know

`website/src/pangenome/PangenomeGraph.tsx` shows one of two sentences when a
drawing fails: "The graph gave no answer in N s." for a timeout, and "The
graph could not be cut here." for anything else. A fetch of the walk file
that is lost is "anything else", so the page says the window could not be
cut when the window was never read. Where rows are withheld the frame sits
beside "Changes here are not listed."

Seen on jb2hubs `inversion-rows` bc74ac87 during the claims gate on ada
(`ada:~/work/walks8-gates/agents/claims-repaired/gate-first.log`, a chr8
zoom read; `gate.log`, KIR under the `rowsnodes` plant), both under a load
average near 20.

- Say only what is known: the graph was not drawn, and offer a retry.
- The sweep's `templates.tsv` lists the sentence; change both together.
- The same lost fetch turned the gate's `rowsnodes` plant from red to
  unjudged, so the gate exits 1 on load alone. A plant whose window comes
  back unjudged should be rerun once before the gate calls it.
