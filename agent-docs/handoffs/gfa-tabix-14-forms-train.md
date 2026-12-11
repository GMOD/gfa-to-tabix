---
name: gfa-tabix-14-forms-train
description: Live thread (11 December): @gmod/gfa-tabix 14.0.0 plus the plugin forms-track truth fixes and a jbrowse-components carrierShare slot; critic findings fixed, approval page published, waiting on the owner's two decisions; nothing released.
metadata:
  repo: graph-walks, jbrowse-plugin-graphgenomeviewer, jbrowse-components, jb2hubs
---

# gfa-tabix 14 and the forms-track train

- Waiting on the owner:
  https://claude.ai/artifact/E6Y91eH1rZ5x6xZc6P3eXd (release the track? release
  JBrowse with the slot?)
- graph-walks `passed-twice` (worktree `.claude/worktrees/passed-twice`, head
  462c0f8): 14.0.0, adds `SiteState.members`; full suite green on ada. The VCF
  gate ran at 78ac42d and changed only rand-chr22-4 (HG03540#1 60 different ->
  629 reader-empty). Before release: copy the gate's calls.tsv over
  `vcf-nightly/expected.tsv`, bump the version
- Plugin `forms-edge-sites` (worktree in that repo, local only, head 0ca47571):
  full suite green on ada. `package.json` and the lockfile are uncommitted and
  point at
  `walks8-evidence/forms-edge-sites-20261211/gmod-gfa-tabix-passed-twice-462c0f8.tgz`;
  never commit that path
- jbrowse-components `carrier-share` (worktree, head f96a947ecf, local): the
  `carrierShare` slot, and "ref" for an empty REF. `label-edge-callout-halo`,
  another thread's branch, also touches the records band
- jb2hubs `gfa-tabix-14` (pushed branch): no visible change, claims gate green
- Shots: `walks8-evidence/forms-edge-sites-20261211/{before,after2}`, taken with
  `shoot-forms.mjs` in ada's `~/work/ggv-forms-1211/`
- Release order: core slot, gfa-tabix 14, bandage-core bump, plugin, configs,
  BandageJS/ggbandage/tube maps bumps, jb2hubs
- Then: the three snarl-sites format reviews
- Subagents run as `CLAUDE_CONFIG_DIR=~/.claude2 claude -p` (owner, 12-11)
