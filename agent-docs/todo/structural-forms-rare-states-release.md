---
name: structural-forms-rare-states-release
description: graph-walks branch rare-states (3347874, worktree .claude/worktrees/rare-states) pools rarer states that agree closely into one state, enforced by formContradictions' `unstood` kind; unreleased. A release needs every consumer green on the exact version, and at chr2:242.0 Mb and chr1:146.95 Mb it changes which haplotypes jb2hubs draws under "another change".
metadata:
  repo: graph-walks
---

# Release the rare-state pooling

- Branch rebuilt 9 December as three commits on main: 2cbff7b `feat` (rare
  states that agree closely stand together; every member agrees closely with
  what is stated; `formContradictions` kinds `unstood` and `loose`), 928a5ed
  `fix` (one place within a join), 3347874 `fix` (a small change across a
  window edge, read whole, counts among a site's summed pieces). Reviewed
  twice: release as 13.4.0
- Consumers on the packed tarball, all green on ada
  (`ada:~/work/gt134-consumers/out/steps.jsonl`): graph-walks' suite, the
  plugin's form tests, typechecks and `check:push`, jb2hubs' pangenome tests,
  bandage-core 28.0.0, BandageJS and ggbandage's bundle (byte-identical);
  the claims gate's `--hubs` half green
- Blocked only by the claims gate's reader half, red on two templates the
  plugin and panbandage still print from a bandage-core older than 27.2.2
  ("{walk}, one of its {n} pieces here", "not on {ref}'s path: sequence not
  compared"). The owner's ruling, relayed by the bandage-core session: keep
  only the new wording and move the consumers. Release when their core-next
  merges land and `scripts/claims-gate.sh` is green
- On screen in the plugin: at LPA the "rarer" row goes from 5% to 4% and
  "other forms" from 52% to 53% (e2e screenshots, not committed)
- Residuals: which rare states stand depends on who is left over (a state
  can regroup when the set changes); inversions with one span and different
  nets can stay "rarer"; promoted-state membership is findable only through
  the forms
- Related: `structural-forms-kind-flip-rarer.md`,
  `structural-forms-read-alike-twins.md`
