---
name: moved-copies-list-second-version
description: What human's list of moved copies (v1, 27 December 2026) still leaves as a false deletion, each kind with its size and an example, and what the next version has to do. No reader changes for it, since a line may hold skips of any length.
metadata:
  repo: GMOD/jb2hubs (website/pangenome-config/movedCopies), then its config
---

# The second version of human's list of moved copies

[docs/moved-copies.md](../../docs/moved-copies.md) says what the list is. The
first version names 67,188 haplotypes at 3,110 stretches. Of 439 losses that it
leaves standing, drawn at random, all are borne out by the haplotypes' own
contigs. These kinds are known to be left:

- **The small remainder beside a moved stretch.** Skips under 1 kb were not
  asked. The graph can skip a moved piece in two parts, the second one small. At
  chrX:52,114,019-52,114,199 the page says "~180 bp deletion" of 122 haplotypes,
  and six of six have those bases turned round near by. At chr16:1,231,002 it says
  "~300 bp deletion" of 322. Ask every skip of 50 bp and more within 1 kb of a
  listed stretch, in the haplotypes that the list names there
- **A copy further off than 100 kb.** Stretches under 20 kb are looked for up to
  100 kb outside, larger ones up to 500 kb. Of 668 lost ones under 20 kb, 8 have a
  copy further off, so about 4,000 of the 330,000 losses may be false, most of 5
  to 20 kb. Asking all of 5 kb and more at 500 kb should take most of them. A
  jumping gene that somebody has elsewhere is no copy of the lost one:
  chr6:33,058,945 has to stay lost in 215
- **The other unit is the one that is gone.** Where a haplotype has one of two
  like units and the graph skips the one it has, the list names it, and nothing
  says that a unit is gone: 36 haplotypes at FCGR, 26 at chr16:1.23 Mb without
  TPSB2, about 30 at KIR. That is silence, not a false statement
- **Not told:** 4,884 haplotypes have no marks on both sides, nine of ten of them
  beside a centromere, and 152 have a gap in the assembly. 927 have a part of the
  stretch turned round in its own place

The numbers behind each kind are in
`~/claude-scratch/false-deletions-2026-12-26/turned-copies/NOTES-FAR.md` on the
laptop.

## Before it goes online

1. `movedCopies.py check`: the 25 known places hold
2. `lead/form.py`, `lead/big2.py` and `lead/words.py` in the folder above: the
   form, and random losses asked of the contigs without an aligner. All large
   losses that most haplotypes stand behind, and 80 short ones
3. `pageholds.sh` (jb2hubs notes in `NOTES-SITE.md` there): the page's own rows,
   asked about every line. No named haplotype may read as lost or gained
4. `graph/mine/final3.sh`: the graph's labels, near and wide
5. A new name, `.moved-copies.v2.bed.gz`, in `movedCopiesUrl` of the human
   dataset, both tracks of `hprc-grch38.json`, `hosted-files.tsv` and the hosted
   README. A hosted file is never overwritten

## The other species

Fly, dog, rice and Arabidopsis have no list. Their pages go by one of 257
stretches that is built into the site, and their graphs in JBrowse say
"deletion" by the graph alone. `build.sh` runs through on fly but names two known
transposon losses (BDSC_576, BOG1_A2), as those elements have few words of their
own. Suggested to the owner on 27 December instead: let the graph say "skips"
for these species, which is true without a list. No answer yet.
