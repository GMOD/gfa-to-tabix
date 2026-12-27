---
name: no-new-claims
description: The proposal of 27 December 2026 to stop adding claims to the pangenome pages and graph and to show the site to a few outside people. Not yet answered by the owner. Says what a claim is, what the owner has already ruled, what the terminology work (branches skips-only) holds until it lands, and what to do after. Read before adding any label, count, row or sentence to the pages or the graph.
metadata:
  repo: jb2hubs, bandage-core, jbrowse-plugin-graphgenomeviewer, gfa-to-tabix
---

# No new claims: state on 2026-12-27, 14:20 EST

A claim is anything the pages or the graph tell a reader about a haplotype: a
label, a count, a row, a key line, a hover, a sentence. Each one has to be held
to the data by the claims gate ([reference/claims-sweep.md](../reference/claims-sweep.md)).

## The proposal, not answered

An agent proposed it on the morning of 27 December, and two later sessions
repeated it:

1. Add no new kind of claim to the pages or the graph
2. Show the site to a few outside people, and let what they ask for decide what
   is added next

The reasons given: taking back one wrong word took a list, a reader, graph code,
a plugin and a site release. Each round found a rarer false loss, because the
graph shows how a haplotype was laid out, not what it has. The site has almost no
users, so nobody outside has said which claims they need.

**The owner has not said yes or no.** Don't cite this file as a ruling.

## What the owner has ruled

The wording is closed: "if we cant confidently say deletion we shouldnt and just
say skip", "and it should be for everything". What is read off the walks says
"skips" and "adds", in every species, human too. "1.1 kb replaced by 4.9 kb",
"inversion" and "no call" stay. "Deletion" is left to an outside source. Don't
ask the owner about it again.

That settles one part of the proposal: no list of moved copies for the other
species, and no second version of human's.

## The terminology work, in progress

Another session is making that change. Until it lands, leave alone every
reader-facing word, `src/skippedReference.ts` and `routeLabel` in bandage-core,
the row names in jb2hubs' `website/src/pangenome`, and
`scripts/check-deletions*` here.

- Branches `skips-only` in bandage-core, the plugin, jb2hubs and this repo. All
  four are on GitHub and none is on a main
- Brief and progress: `BRIEF-SKIPS.md`, `NOTES-SKIPS-G.md` and
  `NOTES-SKIPS-P.md` in
  `~/claude-scratch/false-deletions-2026-12-26/turned-copies/` on the laptop
- The owner sees before and after pictures before any of it is released
- The claims gate's own words follow on this repo's branches `skips-gate` and
  `skips-gate-plants`, with `NOTES-GATE-SKIPS.md` and `NOTES-GATE-PLANTS.md` in
  the same folder

**For that session: bandage-core's CI changed today** (d75efcd4). It no longer
looks for a `core-next` branch. After rebasing `skips-only` onto core's main, name
the other branches in core's `.github/workflows/push.yml`, in the same commit:
`BRANCH: skips-only` in the known-variants job, and `branch: skips-only` for the
plugin. Push those two branches first. Otherwise core is tested with both mains,
which still expect "deletion".

## What still counts as allowed, if the owner says yes

My reading, for the owner to correct:

- **Goes on:** taking out or narrowing a claim, fixing a false one, the gates,
  speed, and the `skips-only` work with the rows for a stretch without a call
- **Waits for somebody to ask:** any new label, count or note. That includes
  names from an outside VCF
  ([idea](../ideas/ready/label-bubbles-with-an-outside-vcf.md)), which the owner
  allows as an exception to the wording but nobody has asked to be built

## Next, in this order

1. Wait until `skips-only` is live on the site and in JBrowse. The live site
   still says "deletion", so pictures or a message made now would be out of date
2. Ask the owner the one open question: stop adding claims, and show the site to
   a few people? Leave the wording out of it
3. If yes: pick two or three first views, look at each one live, and draft a short
   message for the owner. The owner chooses the people and sends it
4. Record the answer in an ADR and delete this file. If no, only delete it
