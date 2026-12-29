# Two films about drawing genome graphs

- **In:** the hosted human and mouse walk files, the human file of paths without small changes, HPRC's assemblies, the
  known-variants table, three pictures and a recording of the live site, and the words in
  `narration*.json`
- **Out:** two narrated 1080p videos

| Film | What it shows | Words | Drawing |
|---|---|---|---|
| A genome graph in a genome browser | JBrowse at RHD, then what a graph, a route and a skip are, why a graph can be cut along the reference and what a cut does to pieces, routes and skips, then the reads for RHD, JBrowse, all of chr1, and RHD's rows on the live page | `narration.json` | `web/film.js` |
| When is it really a deletion? | what has to hold before a jump is called a deletion or a turn an inversion, and how that is checked | `narration-claims.json` | `web/claims.js` |

**The second film is out of date.** It tells what has to hold before the viewer says "deletion", and since 27 December 2026
the viewer says "skips" everywhere. The known-variants
table that it quotes has changed too.

## How they are made

The shapes, counts and byte ranges come from running the released tools on the hosted files. `web/*.js` has when and how
they move. Every frame is a function of its time, so `render.mjs` splits a film among several Chromes.

| Script | What it does |
|---|---|
| `trace-file.mjs` | logs the reads @gmod/gfa-tabix makes for RHD, and decodes the tiles they return |
| `trace-drawing.mjs` | takes the graph's layout, folds and changes from @jbrowse/bandage-core |
| `trace-paths.mjs` | logs the reads for all of chr1 from the file of paths without small changes |
| `trace-cut.mjs` | finds the piece that lies across the cut between RHD's two tiles, and each route's part number on both sides |
| `trace-claims.mjs` | reads a jump over a gap, one that no match spans, and which way chromosomes run through two inversions |
| `count-copies.mjs` | counts copies of jumped DNA, and an inversion's strand, in each chromosome's own assembly |
| `count-table.mjs` | does that for every human deletion of the known-variants table, and prints the table's number beside it |
| `board.py` | says which known variants each release draws right, from `check-deletions.sh`'s output |
| `shoot-live.mjs` | takes a picture of a live page once it stops changing |
| `shoot-page.mjs` | takes a picture of a gene's live pangenome page, once its rows are drawn |
| `record-live.mjs` | records live JBrowse while it is panned and zoomed |
| `narrate.py` | voices `narration.json` with Kokoro, and writes when each line starts |
| `check-words.mjs`, `check-claims.mjs` | fail where a narrator says a number the data does not have |
| `render.mjs` | draws stills, or the video |

## Making it again

In a work folder with `npm install @gmod/gfa-tabix @gmod/tabix @jbrowse/bandage-core generic-filehandle2` run beside a
copy of these scripts, and Kokoro's two model files in `tts/`:

```bash
node trace-file.mjs ../file.json
node trace-drawing.mjs ../drawing.json
node trace-paths.mjs ../paths.json
node trace-cut.mjs ../file.json ../cut.json
curl "https://api.genome.ucsc.edu/getData/track?genome=hg38;track=ncbiRefSeqSelect;chrom=chr1;start=25230000;end=25470000" > ../rhd-genes.json
python narrate.py narration.json ../tts ../voice
./build.sh ..
node render.mjs video ../web ../voice/voice.wav ../film.mp4 60 8
```

- For the second film, run `trace-claims.mjs ../claims.json`, `count-copies.mjs ../copies-cache ../copies.json`,
  `check-deletions.sh --known` with `CORE` set to each release and its output in `out-<version>.txt`, `board.py`, and
  `narrate.py narration-claims.json ../tts ../voice-claims` before `build.sh`. Then render with `FILM=claims`
- `web/fonts/next.woff2` is Instrument Sans, from `@fontsource-variable/instrument-sans`
- `shots/` holds three pictures: `jbrowse-rhd.png`, the graph track at chr1:25,255,001-25,345,000 in a 1440 by 920 window
  at 2 pixels to one, `jbrowse-chr1.png`, all of chr1 in a 960 by 600 window with a 400 px track at 2.5 to one, and
  `page-rhd.png`, from `shoot-page.mjs RHD page-rhd.png 3 740`. `ARC` in `web/film.js` has where the first draws the jump
  over RHD, and `PAGE_ROWS` where the last has its rows, so a new picture needs new places. The words
  under chr1 repeat the key of its picture, which the film cuts off
- `live/` holds the opening, all of its pictures and `times.json`, from a link to the graph track at
  chr1:25,226,501-25,373,500, 560 px tall:
  `CHROME_FLAGS="--enable-gpu --use-angle=gl-egl --ignore-gpu-blocklist" node record-live.mjs <link> ../live 1440 772 1.3333 'wait:1.6,drag:-420:2.6,wait:0.6,drag:420:2.4,wait:0.7,zoom:-17:1.8,wait:5' key`.
  Without the graphics card it has 10 pictures a second, and 35 with it. JBrowse redraws piece by piece after a zoom, so the film dissolves
  over those 0.8 seconds: `REDRAWN` in `web/film.js` has the pictures before and after, which a new recording changes
- The voice comes at -22 LUFS. `render.mjs` raises it to about -16
- Color is position on chr1 in every scene, on the ramp that JBrowse's picture has
- **How a word is said:** `spoken` in `narration.json`. Write `GFA`, since the voice says the last letter of `G F A` as "uh"
- To reword a line, edit `narration.json` and run the last three commands. Only changed lines are voiced again

## Writing the narration

A listener can't look back, so each sentence names its nouns again. The `anti-ai-writing-tropes` skill has the
full checklist, and `scan.sh` finds only part of what it lists.

- **Name the noun, not "it" or "one".** "This piece starts in tile 1, so the whole piece goes into tile 1", for "It stays whole,
  in the tile where it starts"
- **Name who acts.** "gfa-to-tabix writes a note in both tiles", for "both tiles get a note"
- **One word for one thing.** A tile ends at a *cut*. An *edge* is a link in a graph, so the word isn't used
- **Small numbers.** The tiles, the parts of a route and the detours on screen count from 1. The file counts parts along the whole
  chromosome, so its numbers there are 377 and 378, and the detours' are 48 to 310
- **Pictures follow words.** `says(line, words)` in `web/film.js` is when those words are said, and fails where the line no
  longer has them

## What the count of copies takes from the graph

- **Who jumps,** and which stretch of each contig to read: the jump's own length to each side, or 20 to 60 kb if that is
  more. A copy further off, or on another contig, is not seen
- **Nothing else.** It counts 31-letter words in the assembly's own bases, and takes no gene list. HPRC's CAT gene lists
  were projected through a Minigraph-Cactus graph, so agreeing with them is no outside check
- **An assembly can be wrong.** One that folds two copies into one reads as a loss
- **A diverged copy has fewer of the words.** Two chromosomes with an older form of UGT2B17 have half of them, and count
  as having it

## What the films leave out

- Satellite tiles, the node and link index, the coarse graph that a tube map is drawn from, `from-gaf`, and reads
- Repeats, where the reference passes one piece twice. This graph has none on GRCh38 (`revisited:i:0`)
