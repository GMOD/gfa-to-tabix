---
name: gfa-tabix-14-forms-train
description: Live thread (11 December): @gmod/gfa-tabix 14.0.0 (no double count in tandem copies, edge sites keyed so no false "ref") plus the plugin forms-track truth fixes and a jbrowse-components carrierShare slot; branches ready, critic round 2 findings unfixed, nothing published.
metadata:
  repo: graph-walks, jbrowse-plugin-graphgenomeviewer, jbrowse-components, jb2hubs
---

# gfa-tabix 14 and the forms-track train

- graph-walks `passed-twice` (worktree `.claude/worktrees/passed-twice`, head
  78ac42d): 14.0.0, `feat!`; full suite green on ada; VCF gate changes only
  rand-chr22-4 (HG03540#1 60 different -> 629 reader-empty). Before release:
  copy the gate's calls.tsv over `vcf-nightly/expected.tsv`, bump the
  version. Tarball: `walks8-evidence/forms-edge-sites-20261211/gmod-gfa-tabix-passed-twice-78ac42d.tgz`
- Plugin `forms-edge-sites` (worktree in that repo, local only, uncommitted
  tarball dep): draws edge sites, rarer/other blank, "N of M haplotypes (x%)"
- jbrowse-components `carrier-share` (worktree, commit 64dda50338, local):
  slot to drop core's false "% of rows" suffix; needs a JBrowse release:
  ask the owner
- jb2hubs `gfa-tabix-14` (pushed branch): no visible change, claims gate green
- Open: critic round 2 (`walks8-evidence/forms-edge-sites-20261211/critic-round2.md`):
  record counts taken before the fold disagree with rows (fix in gfa-tabix:
  a held-after-fold list), `0` for "another call" draws as Reference, rarer
  reads as ref without `genotypes.reference.show`, fallback no-call span,
  `ref(N)`/`Forms: 1` hover jargon, long commit subjects
- Then: naive-reader + critic on new shots, approval page for the owner,
  release order: core slot, gfa-tabix 14, bandage-core bump, plugin, configs,
  BandageJS/ggbandage/tube maps bumps, jb2hubs
- Subagents run as `CLAUDE_CONFIG_DIR=~/.claude2 claude -p` (owner, 12-11)
