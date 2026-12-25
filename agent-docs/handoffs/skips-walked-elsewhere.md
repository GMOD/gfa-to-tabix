---
name: skips-walked-elsewhere
description: Mouse draws 179 deletions of 10 kb and over where nothing is lost. A rule that removes 118 of them and 3 of the 245 real ones is measured, not built. Next is to hold it to a second species, then build it in bandage-core.
metadata:
  repo: gfa-to-tabix, bandage-core, jb2hubs
---

# Deletions drawn where nothing is lost, 2026-12-25

**Read first:** [the to-do](../todo/breaks-with-no-gap-drawn-as-skips.md). It has the counts, the
rule, what was turned down and what is open. This page has only what it doesn't.

## State

- Evidence and both test scripts are on main (66b150d). No writer, reader or viewer code has
  changed, no hosted file has changed, and the mouse page still draws all 465
- The rule: a skip is no deletion where the same contig's walks step the stretch 0.75 times or more
- Worktree `.claude/worktrees/place-by-neighbours` is level with main and free to reuse or remove

## Next, in order

1. **Hold the 0.75 to a second species.** It was read off the 465 it is scored on. `from-gaf` GFAs
   are at `ada:/mnt/sdb/cdiesh/{flyPangenome,ricePangenome,celegans_pangenome}/build/walks/walks.gfa.gz`.
   Each needs a list of its breaks shaped like mouse's `breaks.jsonl`. `gaptag.py` counts the same
   departures from a walk file; the script that wrote the list was not found. `--gaps` was not used
   for these three, so part out breaks at a run of N first
2. **Build it in the viewer.** Start at `foldedEndKind` (bandage-core `src/threadFold.ts`), which stops
   a walk that runs past the window across a gap, and the function after it, which lists the breaks
   inside the reference drawn. Settle what to draw where the window doesn't hold the whole skip: the
   median skip is 539 kb
3. **Show BEFORE and AFTER in JBrowse before any release.** Places to use: chr4:145-150 Mb, where 50
   of the 179 are, and chr14:69,491,735-69,709,985, which is real and must stay

Trying the viewer before a tag from the writer was the last session's call, not the owner's. A tag is
a format change, with the reviews that takes.

## Data

`ada:~/claude-scratch/place-by-neighbours/`, about 180 MB:

- `python3 -I -c "exec(open('covjudge.py').read())"`, run there, prints the rule's table again
- `cn.chr*.tsv` copy counts, `cov2.all` times walked, `breaks.jsonl` and `breaks.verdicts.jsonl`
  copied from `../tier-fix-1224/scripts/`. `cov.all` is from the raw alignments and misleads
- The hosted mouse file's build: `ada:/mnt/sdb/cdiesh/mousePangenome/walks-2026-12-24/` (GFA) and
  `walks-gapmarks-2026-12-24/` (walk file). Build into a new folder and host under a new name

## Watch for

- **Two C57BL/6 assemblies are not a "should be blank" test.** 12 of their 39 are real differences
- **"Fewer copies" is about the assembly,** which can have collapsed a repeat, not about the mouse
- Another session was editing bandage-core's `breakpoint-mark` worktree at 00:38 on 12-25, on how
  inversions are drawn. Check who is in there before touching `src/`
- ada was at a load of 60. Start long runs detached and at `nice -n 19`

## Found on the way, filed nowhere else

- **Docs lack a rule for merged repeats:** in a graph that merges copies, a window gives the right
  copy number only if it covers every copy the reference has. Tested on the C4, PGA, GL7 and AMY2B
  loop graphs (`loops/` in the folder above): all visits counted over every copy, 13% of nodes right
  at PGA over half of them. It belongs beside "Can I trust where a haplotype is placed in a repeat?"
  in `docs/faq.md`
- **No hosted walk file has that problem.** The headers of all 11 found listed state `revisited:i:0`,
  read live on 12-25
- **Walk files were never timed against gbz-base,** in a browser or out of one, and that comparison is
  the case for having a format. `../todo/query-time-unmeasured.md` covers gfaidx alone
