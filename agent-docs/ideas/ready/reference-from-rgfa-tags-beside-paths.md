---
name: reference-from-rgfa-tags-beside-paths
description: vg convert -f --rgfa-path writes the reference as SN/SO/SR tags in place of its line and keeps the other haplotypes as W lines; gfa-to-tabix then finds no reference path, for the index or for --walks, unless vg is also given --rgfa-pline.
metadata:
  repo: gfa-to-tabix
---

# Take the reference from rGFA tags when the other paths are lines

- The rGFA specification (gfatools `doc/rGFA.md`) defines rGFA as GFA with
  `SN`, `SO` and `SR` on each segment and no overlaps. It says nothing for
  or against P and W lines, so "an rGFA has no haplotypes" is true of
  minigraph's output and not of the format
- `vg convert -f -P 'GRCh38#0#chr1#0' docs/figures/walks-example.gfa`
  (vg 1.69.0, run 2026-12-01) tags segments 1 to 9 with
  `SN:Z:GRCh38#0#chr1#0`, leaves segment 10 untagged, drops GRCh38's W line
  and keeps the four other W lines
- On that file the index stops with `the paths name 4 assemblies; pick the
  reference with --reference`, and `--walks --refs GRCh38` with
  `--refs GRCh38 matches no path's sample`: the reference is in the tags
  alone, and both commands look for it in a line
- With vg's `-B` (`--rgfa-pline`) the reference is a line too, and
  `--reference GRCh38` and `--walks --refs GRCh38` both work.
  `docs/index-format.md` tells a user to add it
- A file with every S line tagged and W lines besides is read by its tags,
  and its index has no `#samples` line and no `SB:H:` bits. `--walks` reads
  its W lines as it reads any GFA's
- The change would rebuild a reference path from the rank 0 segments'
  `SN` and `SO` where no line names it, for the index and for `--walks`.
  vg's `SN` there is `GRCh38#0#chr1#0`, with the fourth field that
  [Path names](../../../docs/walks-writer.md#path-names) reads as a start
