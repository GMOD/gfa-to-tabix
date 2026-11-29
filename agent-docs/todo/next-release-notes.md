---
name: next-release-notes
description: The next gfa-to-tabix release's notes must say that build now writes GfaTabixAdapter, which graph plugin 10.18.0 and older cannot load; the release workflow's generated notes carry only the compare link.
metadata:
  repo: gfa-to-tabix
---

# Next release notes

`release.yml` creates the release with `gh release create --generate-notes`.
With commits pushed straight to main, that body is only the "Full Changelog"
compare link, so paste the notes below into the release after the workflow
makes it, as v5.0.1's were.

- Before publishing, check which graph plugin release first registers
  `GfaTabixAdapter`. Plugin 10.18.0, published on 29 November, does not: its
  `src/` has only `RgfaTabixAdapter`. The rename is on the plugin's
  `gfa-adapter-names` branch, after the 10.18.0 tag. Below, 10.19.0 stands
  for that release.
- A config this release writes doesn't load on older plugins. Decide whether
  that makes this release a major version.

## Draft

`build` writes its track config with `"type": "GfaTabixAdapter"`, the graph
plugin's new name for `RgfaTabixAdapter`.

- **The config needs jbrowse-plugin-graphgenomeviewer 10.19.0 or later.** On
  plugin 10.18.0 or older, a config this release writes does not load. Pin the
  newer plugin, or change the type back to `RgfaTabixAdapter`.
- Configs written by earlier releases still load: the plugin keeps
  `RgfaTabixAdapter` as a hidden alias.
- The index files are unchanged, so no rebuild is needed.
