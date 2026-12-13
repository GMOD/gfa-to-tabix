---
name: claims-sweep-fold-key-line-scope
description: The claims sweep still lists drawing:fold-scope as expected red, because it does not read the fold's key line ("{n} sites under {bp} folded", bandage-core 30.3.0) as the drawing's stated scope; teaching it to would let the expected-red row go.
metadata:
  repo: gfa-to-tabix
---

# The sweep reads the fold's key line as the drawing's scope

- `docs/walks-container/checks/claims-sweep/expected-red.tsv` keeps
  `drawing:fold-scope`: the fold's threshold grows with the span drawn, so a
  wider or narrower read folds under another threshold and the drawings differ
- From bandage-core 30.3.0 a graph folded to threads states that threshold in
  one key line, "{n} sites under {bp} folded, {n} carried by most haplotypes".
  `templates.tsv` lists the line and `foldScope` holds its numbers (0b0862d,
  af75a55), but the sweep's zoom comparison does not yet take the stated
  `{bp}` as the scope under which two reads may differ
- To do: have the zoom route compare two reads of one window only at sites of
  the larger of their two stated thresholds or more, then drop the
  expected-red row and prove the route red on a planted fold that hides a site
  over its stated threshold
