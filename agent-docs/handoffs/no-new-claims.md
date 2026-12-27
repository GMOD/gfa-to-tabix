---
name: no-new-claims
description: The proposal of 27 December 2026 to stop adding claims to the pangenome pages and graph and to show the site to a few outside people. Not yet answered by the owner. Says what a claim is, what the owner has already ruled, and what to do next. The terminology work is live. Read before adding any label, count, row or sentence to the pages or the graph.
metadata:
  repo: jb2hubs, bandage-core, jbrowse-plugin-graphgenomeviewer, gfa-to-tabix
---

# No new claims: state on 2026-12-27, 16:57 EST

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
"skips" and "adds", in every species, human too. "1.1 kb replaced by 4.9 kb" and
"inversion" stay. "Deletion" is left to an outside source. What nothing is known
of is "unknown", never "no call": "the term 'no call' is similar to 'variant
calling'", "which is something we've tried to now 'avoid' by using neutral
terminology". It is drawn plain grey, since the owner did not like the dashed
line. Don't ask the owner about any of it again.

That settles one part of the proposal: no list of moved copies for the other
species, and no second version of human's.

## The terminology work is live

Since 27 December, 16:57 EST. bandage-core 42.0.0, graph plugin 16.0.0 and the
site say "skips", "adds" and "unknown" in every species, and a row is grey over
what is unknown of its haplotypes and over nothing else. The claims gate and
`scripts/check-deletions*` hold the words. jb2hubs' ADR 0009 has the decision.

## What still counts as allowed, if the owner says yes

My reading, for the owner to correct:

- **Goes on:** taking out or narrowing a claim, fixing a false one, the gates and
  speed
- **Waits for somebody to ask:** any new label, count or note. That includes
  names from an outside VCF
  ([idea](../ideas/ready/label-bubbles-with-an-outside-vcf.md)), which the owner
  allows as an exception to the wording but nobody has asked to be built

## Next, in this order

The owner said on 27 December that "these labels, counts, notes have been SO
TROUBLESOME" and asked for a structural answer. The proposal made then would settle
this one too: `~/todos/pangenome-rows-are-routes.md` on the laptop. Ask about that one
first.

1. Ask the owner the one open question: stop adding claims, and show the site to
   a few people? Leave the wording out of it
2. If yes: pick two or three first views, look at each one live, and draft a short
   message for the owner. The owner chooses the people and sends it
3. Record the answer in an ADR and delete this file. If no, only delete it
