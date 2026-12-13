---
name: grouping-layers-dial-back
description: Live thread (13 December): the audit's decision that the jb2hubs page's rows are the one grouping shown, held to the VCF, and every other grouping goes. The plugin's forms track is removed on a reviewed branch that waits on the plugin's ^30.3.0 bump; the library's own grouping, the page's copy of the join rule and the rows on the nightly are next.
metadata:
  repo: graph-walks, jbrowse-plugin-graphgenomeviewer, jb2hubs, gfa-to-tabix
---

# One grouping, held to the VCF

The 13 December audit found the reader's per-haplotype calls sound and four
layers that group and name them, each with its own rule for "the same
change": @gmod/gfa-tabix's `structuralForms` (read by the plugin's forms
track), jb2hubs' walk rows (`pangenomeWalkForms.ts`), jb2hubs' callset
sidecar rows (`pangenomeSvStates.ts`) and the merge scripts of the hosted
HPRC SV callset. A Fable decider, criteria first, ruled: the walk page's rows
stay as the only grouping shown and earn their place against the VCF; the
rest that groups goes; nothing is promoted into the library on the way. A
Fable referee ruled no format addition
(`../ideas/waiting-on-a-number/snarl-sites-from-the-writer.md`).

Done:

- The page's rows hold at the two windows where the 9 December comparison
  marked six contradicted (`../todo/claims-sweep-truth-independent.md`)
- The page's own read call is on the nightly as a second pass
  (`../reference/walks-against-vcf.md`)
- The plugin's forms track is removed on branch `drop-forms-track`
  (`.claude/worktrees/drop-forms-track`, five commits, 8e198b84 to
  025a2c76): a stub keeps both adapter names so a saved session loads and
  that track alone errors. Format, typechecks, lint and the unit suite were
  green on ada and an Opus review traced the saved-session path through
  JBrowse core and found nothing to fix. Not seen in a running JBrowse
- jbrowse-components' HPRC haplotypes tutorial states the page's floor as
  the page applies it (local main 5c7619b013, 21cd93c0bc; pushed with that
  checkout's next push)

Next, in order:

- **Land the plugin branch** once the bandage-core session's `^30.3.0` bump
  and plugin release are out: rebase, push for CI, then the next plugin
  major and `pnpm dep` in jbrowse-plugin-list on the laptop. The
  `records.labels.carrierShare` wait in `gfa-tabix-14-forms-train.md` ends
  with it
- **Rows on the nightly:** the 13 December method over the nightly's
  windows (`~/src/walks8-evidence/vcf-truth-20261213/`: `dump.ts` runs the
  page's `walkFileForms`, `atwin.py` cuts each allele traversal to the
  window, `judge.py` holds each row's members), with the allele cards'
  carriers, proven red on a plant
- **@gmod/gfa-tabix 15:** export `joinDepartures` with each run's parts so
  jb2hubs drops its copy (`pangenomeWalkForms.ts` `joinedRuns`); remove the
  states, rare fold, `other` and form labels, keeping what the page reads
  (placement, `floorBp`, `minCarriers`, `unplaced`, `pastEdge`,
  `calledOver`, `markTag`, `sizeTag`). Consumers: jb2hubs (10 files under
  `website/src/pangenome`, 3 under `pangenome-config/checkForms`), the
  claims sweep's `cases.mjs`, `hubs.mjs` and `hubsTruth.mjs`, and the docs'
  `structural-forms.md`. The todos `structural-forms-*`,
  `forms-track-truth-audit` and `summed-mark-span-and-label-disagree` go
  with it
- **jb2hubs:** the 500 bp spot merge (`SAME_CHANGE_BP`) stays only if the
  rows check shows the VCF's alleles agree where it merges; the callset
  reader's rare fold folds no state at `minCarriers` 1, which every dataset
  that reads a sidecar has (11 to 47 haplotypes), unless a sidecar file
  itself carries a rare state, unchecked; it and "another change" go once a
  sweep renders those pages
  (`../todo/jb2hubs-callset-rows-unprovable-claims.md`); HPRC's unread
  sidecar scripts go (`../todo/jb2hubs-hprc-sidecar-unread.md`)
- Filed apart: `../todo/jb2hubs-sv-callset-own-merge-rules.md`,
  `../todo/claims-sweep-fold-key-line-scope.md`,
  `../todo/reader-deviations-reaudit.md`

Known and unchanged: at chr2:242.0 Mb 320 placed haplotypes sit in 243 rows
of under 5 members; the rows are true there and say little.
