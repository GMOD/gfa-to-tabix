---
name: skips-walked-elsewhere
description: Mouse draws 179 deletions of 10 kb and over where nothing is lost. The fix draws a deletion only where one alignment steps over it, and is built and tested on a bandage-core branch, not released. Next is the owner's yes on the pictures.
metadata:
  repo: gfa-to-tabix, bandage-core, jb2hubs
---

# Deletions drawn where nothing is lost, 2026-12-25

**Read first:** [the to-do](../todo/breaks-with-no-gap-drawn-as-skips.md). It has the counts, the
rule, what was turned down and what is open. This page has only what it doesn't.

## State

- Evidence and test scripts are on main. The viewer's fix is on a branch. No hosted file has changed,
  and the mouse page still draws all 465
- The rule: reference is drawn as deleted only where one alignment steps over it. It replaced the 0.75
  rule on 12-25, after three format reviews and a trace of the cause
- Worktree `.claude/worktrees/place-by-neighbours` is level with main and free to reuse or remove

## Next, in order

1. **Waiting on the owner:** a yes to release, from the pictures at
   https://claude.ai/artifact/QkMZBJe2oigk47V4r8Qoon. The question is the cost: real deletions that no one
   alignment shows, as at chr14:69.5 Mb, lose their label too
2. **Then release** bandage-core's local branch `skips-over-breaks` (62a64af0, on 40.1.2), not pushed: fetch,
   rebase, run the suite and `gate:inversions` again, then the graph plugin, then the plugin list
3. **Worth adding with it:** a line in the key where threads stop at such a break

On 12-25 the suite (4,271 tests), lint, format and types passed, and so did `gate:inversions`. The last
test was added after, and only its file was run again. The branch has had no outside code review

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
