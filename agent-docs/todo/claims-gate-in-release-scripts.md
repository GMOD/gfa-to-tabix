---
name: claims-gate-in-release-scripts
description: The claims gate runs before jb2hubs deploys (scripts/claimsGate.sh, presync), but no release script of @gmod/gfa-tabix or @jbrowse/bandage-core runs it on the packed tarball, so a release can change a printed claim the gate would catch.
metadata:
  repo: gfa-to-tabix, bandage-core
---

# The claims gate is not in the reader's or bandage-core's release scripts

`docs/walks-container/checks/claims-sweep/gate-ada.sh` takes `--reader <tgz>`
and `--core <tgz>`: it installs the stack with the packed tarball in place of
the published package and runs the sweep's three windows and its plants on ada.
jb2hubs calls it before every deploy (`scripts/claimsGate.sh` from
`website/package.json`'s `presync`). Nothing calls it before a release of the
packages the sweep reads.

- @gmod/gfa-tabix: the release script should pack the reader and run
  `gate-ada.sh --reader <tgz>`, and with `--hubs` on jb2hubs main's website
  where the release changes `structuralForms` or the walk forms.
- @jbrowse/bandage-core: the same with `--core <tgz>`, which holds the
  plugin's hover, the fold and panbandage's labels.
- Both fail the release on a red gate, as jb2hubs' `presync` fails the deploy.
