---
name: name-off-reference-sequence
description: Every graph picture answers where and how long a stretch off the reference is, never what it is. Collapsed sites make it sharper, since 216 kb becomes one thin line with a number. Ranked the largest gap by two direction reviews on 29 November; it comes after train one and the held layout, ahead of train two.
metadata:
  repo: bandage-core, jbrowse-plugin-graphgenomeviewer
---

# Say what a stretch off the reference is

- At chr7:102,489,801 the 206–216 kb band carried by 138 haplotypes is the whole question at a segdup locus, and nothing says whether it is a copy of a nearby gene, a repeat, or sequence of its own.
- The direction review of 29 November ranked this first among what the plan lacks. The ruling it rests on dates from 12 November: a geneticist must be able to say what an off-reference stretch is (copies of what, gene, repeat class, carriers).
- A wrong name is worse than none, so a name needs a trust rule and a check that fails when it is wrong.
- Candidate sources: HPRC release 2 per-assembly annotation on UCSC GenArk as range-readable bigBed (hub `contrib/hprc2annot/`, `bbi/rmsk.bb`), joined through the walk file's `hapOffset` and `hapBp`; or which GRCh38 interval the sequence aligns to.
- The first step asserts little: a hover line or colour chip naming the matched interval, gene or repeat class.
- Every tool in the field that people reach for names this sequence: the HPRC paper's Bandage figures colour nodes by gene, the amylase papers draw gene arrows, and VRPG, PangyPlot and UCSC show annotation tracks. Showing HPRC's own per-assembly annotation, with its source and the haplotype it comes from, is not a claim made by the viewer. Try it first at chr7 and KIR, whose 28–48 kb inserts are likely the genes GRCh38 lacks.
- **Literature, 29 November (`walks8-evidence/sessions-20261129/literature/review.md`):**
  - Paralog names are unreliable in segmental duplications. pangene shows a CYP2D7-only haplotype labelled CYP2D6, and LiftOn reports 158 genes unmapped and 86 with spurious copies, owing to copy number.
  - So label at the level the evidence supports: "copy of GRCh38 chrN:a-b" (the `odgi untangle` idea, no gene call), the gene family, or the RepeatMasker class.
  - Suppress a paralog name where the lifted gene is multi-copy or the stretch overlaps a segdup.
  - No published viewer labels off-reference sequence from per-assembly annotation.
- **Plan and probe, 29 November (Fable, read-only; `walks8-evidence/sessions-20261129/naming-plan/`, start with `trust-check.tsv` and `ada/labels.summary.txt`):**
  - No format change is needed.
    - `departure` rows already carry `path hapStart ownBp missingBp`.
    - HPRC's hub has `liftoffGenes.bb`, `catGenes.bb`, `segdups.bb` (SEDEF) and `censat.bb` under `contrib/hprc2annot/`, with PanSN contig names equal to the walk file's `path`.
    - rmsk is at `bbi/<name>.rmsk.bb`; its name differs per hub, so read it from `trackDb.txt`.
  - **Trust rule:** the carrier's contig bases at `[hapStart, hapStart+ownBp)` equal its node bases in walk order. It was exact at four chr6 departures, and every planted shift fails at 17–28% identity. The rule is not yet run on chr19 or chr2 slices. A flank rule is not exact, so don't use it.
  - **KIR:** all four probed carrier stretches lie entirely inside SEDEF segdups. The "46.8 kb" loop is the carrier's own KIR2DL4 and KIR3DL1, which the graph placed elsewhere. Under the paralog rule every KIR label reads "segmental duplication · <carrier>". That label is true but says little.
  - **Plain insertion:** at chr2:25,999,420 (2,781 bp, HG01109#1), RepeatMasker shows SVA_F over 2,529 bp.
  - **Build order:**
    - the trust check in graph-walks;
    - a per-stretch contig position in the runs read (KIR draws from runs);
    - site members in bandage-core, joined before the fold;
    - a pure label function;
    - a hub-config generator;
    - a plugin fetch and chip behind a setting.
  - **Chip:** `2.8 kb · SVA_F · HG01109#1`. The carrier is the first haplotype by name within the most-carried length. The hover gives the source and version, the contig interval, the segdup partner, CAT IDs, and "other haplotypes here are not named".
  - **Risks:**
    - UCSC timed out ada's connections after about ten minutes of range reads, while the laptop still reached it. Throttling under 464 hubs is the open risk.
    - The chip will rarely show a gene name at the demo loci.
- **Trust check built, 29 November** (graph-walks main, 9b4ce87; not released):
  - `departureBases(tables, sequences, k)` gives a departure's own bases in walk order, or undefined where the cut cannot state every base. `sameBases` compares them with a contig's. Both are in `docs/cut.md` under "Own bases"; the runner is `scripts/departure-bases.ts`.
  - Six planted breaks each turn its tests red (`walks8-evidence/sessions-20261130/naming-trust/proofs.jsonl`).
  - On real data against GenArk `.2bit` files, all 527 stretches at chr6, chr2 and chr19 are equal at shift 0, and all 2,108 planted shifts differ (`final/*.tsv` there). The SVA row matches 2,781 of 2,781 bases. The KIR rows of at least 500 bp are all equal once their pieces are read in full.
  - Reversed steps are rare: 28 of 72,300 checkable chr6 departures over all haplotypes, nearly all near contig position 26.7 Mb. A chr6:25–29 Mb set covers 11 of them.
  - On a default read, 4.6% of chr6 departures of at least 500 bp are not checkable: placeholder steps, stretches over the 65,536 bp attach limit, or missing bp.
  - **Find the assembly by contig name, not by haplotype number.** HG03516#2's contig JAGYYT020000030.1 is in the assembly `asm_index.csv` lists for HG03516#1.
  - The chr2 and chr19 slices with bases were cut by node id from the full GFA and are in `ada:~/work/walks8-gates/agents/naming-trust/`. They are not hosted.
- **Build plan, 29 November** (Fable, measured; `walks8-evidence/sessions-20261130/naming-build-plan/plan.md`, with tables in `out/`). It supersedes the build order and chip above where they differ. No format change.
  - **RepeatMasker only.** The chip names the family whose aligned bases cover more than half of the carrier's stretch, otherwise nothing. Segdup, gene and satellite reads are dropped: on 69 stretches at 21 sites they would change no label. KIR gets no chip.
  - Aligned bases come from the bigBed's `description` column, not the feature's extent, which would change 46 of 69 labels.
  - **Trust is stamped per haplotype:** a generator picks the hub by contig membership and runs the bases check on a chr6 stretch; a haplotype with no entry in the generated config gets no fetch and no chip.
  - **Carrier:** the most-carried length among carriers with a hub entry, then the first by path name. Carriers of one site never disagreed (117 pairs). The lead chip reads `2.9 kb · SVA_F · HG00642#2`.
  - **Order:** label function (bandage-core), `ownRuns` (graph-walks), site carriers and chip text (bandage-core), generator for the demo carriers (plugin `scripts/`), fetch and chip behind a "Repeat names" setting that is off by default (plugin), then the full config hosted as `demos/hprc/hprc-r2-assembly-hubs.json`.
  - **The three library steps are built** (proofs in `walks8-evidence/sessions-20261130/naming-build/`):
    - `repeatName` in bandage-core gives the planner's label on all 69 measured stretches (branch `naming` in `~/src/bandage-core-naming`, 32a7ec8, unpushed).
    - `ownRuns` is on graph-walks main (564a4fa, unreleased). The plan's rule missed departures between two fragments of one walk, 364 fixture rows; it now also gives a row per fragment end that rejoins the reference, and equals the cut's departure rows in both directions on every fixture and on 4.7 million hosted rows.
    - Site carriers and chip text in bandage-core (81c8050 on `naming`, unpushed): 105 of 107 site nodes get carriers at the plan's windows, the same from a cut and from runs. A site whose breakpoint touches or passes the drawn reference's edge gets none, since runs cannot state a departure whose far end lies outside the window.
    - Owed: a planted break for that edge rule's test, and a graph-walks release before bandage-core's `naming` builds in CI.
  - **The generator is built** (plugin branch `naming` in `~/src/jbpgv-naming`, e577af33, on the loose-ends branch; `walks8-evidence/sessions-20261130/naming-plugin/`). Entries for the eleven demo carriers, each passing the bases check with all planted shifts differing; CHM13#0 gets none. An assembly is chosen when it is the only one of the sample's that holds any of the haplotype's contigs: "holds all" fails for every maternal haplotype, whose mitochondrial contig is in no hub.
  - **JBrowse's BigBedAdapter reshapes RepeatMasker rows:** it keeps the first `.out` line of each feature, split into fields. Decided: map those fields, strictly, and add no reader of our own. First-line reading can only lower a family's count, so a name it gives is true, and it gives the plan's label on all 69 stretches. The hover states no base count it has not got. A raw-rows reader is the fallback if that ever silences a real name.
  - **Where the read is made, decided 29 November after a Fable review** (the owner: cross-track interactions are tricky and generally avoided). The display does not read. An `assemblyHubsLocation` slot on the walks adapter names the hub map; one plugin RPC, modelled on `GetGraphReads`, is called with the track's own adapter config; the adapter reads each carrier interval in the worker through `getSubAdapter` and returns a name, none or failed.
    - The display's cache is keyed by hub file, contig and interval, and the chip map is derived from the graph on screen, so a stale result has nowhere wrong to land.
    - After three files fail in a row, no more reads that session, with one notice.
    - An SVG export waits for the names request to settle.
    - Precomputing the names into a hosted side file is the better shape if the setting is ever on by default: no view-time requests, raw rows, checkable offline. It can sit behind the same adapter method later.
  - bandage-core `naming2` (`~/src/bandage-core-naming2`) is `naming` rebased onto `loose-ends`; the edge rule's planted break is recorded.
  - Being built: the RPC, the setting, the chip and hover, then pictures for the owner.
  - Before any release: BEFORE/AFTER at chr2:25,999,420 and chr19:54.7–54.9 Mb beside the hub's RepeatMasker track, shown to the owner.
- **Decided 29 November:** lead with plain insertions (SVA and other repeats, and one non-segdup gene insertion still to find). KIR is kept as the test that the rule stays silent. The decisions review's own reversal condition was "paralog suppression leaving most stretches unnamed", and it is met at KIR, so the held layout goes before naming. At segdup loci, what a stretch is comes from synteny rows with per-row gene models, not from a chip.
