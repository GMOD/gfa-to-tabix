# Two films about drawing genome graphs

- **In:** the hosted human and mouse walk files and coarse tier, HPRC's assemblies, the known-variants table, the C4
  files of jb2hubs' human page, two pictures of the live viewer, and the words in `narration*.json`
- **Out:** two narrated 1080p videos

| Film | What it shows | Words | Drawing |
|---|---|---|---|
| A genome graph in a genome browser | RHD from the graph through tiles, byte ranges and the fold to JBrowse, then C4 as a loop and as rows | `narration.json` | `web/film.js` |
| When is it really a deletion? | what has to hold before a jump is called a deletion or a turn an inversion, and how that is checked | `narration-claims.json` | `web/claims.js` |

## How they are made

The shapes, counts and byte ranges come from running the released tools on the hosted files. `web/*.js` has when and how
they move. Every frame is a function of its time, so `render.mjs` splits a film among several Chromes.

| Script | What it does |
|---|---|
| `trace-file.mjs` | logs the reads @gmod/gfa-tabix makes for RHD, and decodes the tiles they return |
| `trace-drawing.mjs` | takes the graph's layout, folds and changes from @jbrowse/bandage-core |
| `trace-tier.mjs` | reads the coarse tier around RHD |
| `trace-c4.mjs` | lays out C4's loop, and finds each path in its assembly by its bases |
| `trace-claims.mjs` | reads a jump over a gap, one that no match spans, and which way chromosomes run through two inversions |
| `trace-fcgr.mjs` | finds who jumps over FCGR3A, and takes each one's genes from jb2hubs' table, which names them by the assembly's own bases |
| `count-copies.mjs` | counts copies of jumped DNA, and an inversion's strand, in each chromosome's own assembly |
| `count-table.mjs` | does that for every human deletion of the known-variants table, and prints the table's number beside it |
| `board.py` | says which known variants each release draws right, from `check-deletions.sh`'s output |
| `shoot-live.mjs` | takes a picture of a live page once it stops changing |
| `narrate.py` | voices `narration.json` with Kokoro, and writes when each line starts |
| `check-words.mjs`, `check-claims.mjs` | fail where a narrator says a number the data does not have |
| `render.mjs` | draws stills, or the video |

## Making it again

In a work folder with `npm install @gmod/gfa-tabix @gmod/tabix @jbrowse/bandage-core generic-filehandle2` run beside a
copy of these scripts, and Kokoro's two model files in `tts/`:

```bash
node trace-file.mjs ../file.json
node trace-drawing.mjs ../drawing.json
node trace-tier.mjs ../tier.json
node trace-c4.mjs <jb2hubs>/website/pangenome-config ../c4.json
curl "https://api.genome.ucsc.edu/getData/track?genome=hg38;track=ncbiRefSeqSelect;chrom=chr1;start=25230000;end=25470000" > ../rhd-genes.json
python narrate.py narration.json ../tts ../voice
./build.sh ..
node render.mjs video ../web ../voice/voice.wav ../film.mp4 60 8
```

- For the second film, run `trace-claims.mjs ../claims.json`,
  `trace-fcgr.mjs <jb2hubs>/website/pangenome-config ../fcgr.json`, `count-copies.mjs ../copies-cache ../copies.json`,
  `check-deletions.sh --known` with `CORE` set to 40.0.1, 40.1.6 and 40.3.0 and its output in `out-<version>.txt`,
  `board.py` with `40.0.1="24 December" 40.1.6="25 December" 40.3.0="26 December"`, and
  `narrate.py narration-claims.json ../tts ../voice-claims` before `build.sh`. Then render with `FILM=claims`.
  All three releases are scored on the table that expects the newest one, so what 40.3.0 mends doesn't wait there
- `web/fonts/next.woff2` is Instrument Sans, from `@fontsource-variable/instrument-sans`
- `shots/` holds two pictures: RHD in JBrowse in a 1440 by 920 window at 1.5 pixels to one, and the rows of the C4 page
  at 2 to one. `SHOT` in `web/film.js` has where the first draws the ends of the deletion, so a new picture needs new
  places
- To reword a line, edit `narration.json` and run the last three commands. Only changed lines are voiced again

## What the count of copies takes from the graph

- **Who jumps,** and which stretch of each contig to read: the jump's own length to each side, or 20 to 60 kb if that is
  more. A copy further off, or on another contig, is not seen
- **Nothing else.** It counts 31-letter words in the assembly's own bases, and takes no gene list. HPRC's CAT gene lists
  were projected through a Minigraph-Cactus graph, so agreeing with them is no outside check
- **An assembly can be wrong.** One that folds two copies into one reads as a loss
- **A diverged copy has fewer of the words.** Two chromosomes with an older form of UGT2B17 have half of them, and count
  as having it

## What the films leave out

- Satellite tiles, the node and link index, `from-gaf`, and reads
- C4's loop is from a pggb graph of 24 chromosomes, which merges the copies. The walk file's graph does not
