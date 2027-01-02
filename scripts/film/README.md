# Films about drawing genome graphs

- **In:** the hosted human and mouse walk files, HPRC's assemblies, the
  known-variants table, the README's picture of RHD in JBrowse, and the words in
  `narration*.json`
- **Out:** narrated 1080p videos

| Film | What it shows | Words | Drawing |
|---|---|---|---|
| How gfa-to-tabix works | what a graph, a route and a skip are, why a graph can be cut along the reference and what a cut does to routes and skips, then the reads for RHD, and the JBrowse graph plugin | `narration.json` | `web/film.js` |
| When is it really a deletion? | what has to hold before a jump is called a deletion or a turn an inversion, and how that is checked | `narration-claims.json` | `web/claims.js` |

**The film on deletions is out of date.** It explains when the viewer says "deletion", but since 27 December 2026
the viewer says "skips" everywhere. The known-variants
table that it quotes has changed too.

## How the films are made

The shapes, counts and byte ranges come from running the released tools on the hosted files. `web/*.js` has when and how
they move. Every frame is a function of its time, so `render.mjs` splits a film among several Chromes.

| Script | What it does |
|---|---|
| `trace-file.mjs` | logs the reads @gmod/gfa-tabix makes for RHD, and decodes the tiles they return |
| `trace-drawing.mjs` | takes the graph's layout, folds and changes from @jbrowse/bandage-core |
| `trace-cut.mjs` | finds the piece that lies across the cut between RHD's two tiles, and each route's part number on both sides |
| `trace-claims.mjs` | reads a jump over a gap, one that no match spans, and which way chromosomes run through two inversions |
| `count-copies.mjs` | counts copies of jumped DNA, and an inversion's strand, in each chromosome's own assembly |
| `count-table.mjs` | does that for every human deletion of the known-variants table, and prints the table's number beside it |
| `board.py` | says which known variants each release draws right, from `check-deletions.sh`'s output |
| `shoot-live.mjs` | takes a picture of a live page once it stops changing |
| `shoot-jbrowse.sh` | takes the docs' and the film's two pictures of live JBrowse at RHD, as the track opens and with three haplotypes' routes lit |
| `narrate.py` | voices `narration.json` with Kokoro, and writes when each line starts |
| `check-words.mjs`, `check-claims.mjs` | fail on a number in the narration that is not in the data |
| `render.mjs` | draws stills, or the video |

## Making a film again

In a work folder with `npm install @gmod/gfa-tabix @gmod/tabix @jbrowse/bandage-core generic-filehandle2` run beside a
copy of these scripts, and Kokoro's two model files in `tts/`:

```bash
node trace-file.mjs ../file.json
node trace-drawing.mjs ../drawing.json
node trace-cut.mjs ../file.json ../cut.json
curl "https://api.genome.ucsc.edu/getData/track?genome=hg38;track=ncbiRefSeqSelect;chrom=chr1;start=25230000;end=25470000" > ../rhd-genes.json
./shoot-jbrowse.sh ..
python narrate.py narration.json ../tts ../voice
./build.sh ..
node render.mjs video ../web ../voice/voice.wav ../film.mp4 60 8
```

- For the film on deletions, run `trace-claims.mjs ../claims.json`, `count-copies.mjs ../copies-cache ../copies.json`,
  `check-deletions.sh --known` with `CORE` set to each release and its output in `out-<version>.txt`, `board.py`, and
  `narrate.py narration-claims.json ../tts ../voice-claims` before `build.sh`. Then render with `FILM=claims`
- `web/fonts/next.woff2` is Instrument Sans, from `@fontsource-variable/instrument-sans`
- The last scene has the two pictures of JBrowse in `docs/walk-file-at-rhd.md`, `rhd-jbrowse.png` (also in the README) and `rhd-threads.png`. Shoot them again
  after a release that changes how the plugin draws, and change nothing in them: the film's own labels go on top.
  One haplotype of HG00097 goes through RHD, one of HG00099 skips it and one of HG01106 has a second copy.
  The labels say "a haplotype of", since HG00099's other haplotype has RHD, as the film's first scene shows
- The voice comes at -22 LUFS. `render.mjs` raises it to about -16
- Color is position on chr1, so DNA off the reference is grey, as in JBrowse. That holds in every scene but the last, on the ramp that JBrowse's picture has. Red is always a skip, but JBrowse draws a skip as grey dots
- **How a word is said:** `spoken` in `narration.json`. Write `GFA`, since the voice says the last letter of `G F A` as "uh"
- To reword a line, edit `narration.json` and run the last three commands. Only changed lines are voiced again

## Writing the narration

After any change, read the whole script aloud once and ask after each line what a viewer would ask next: of how many, which
file, what about the rest. A line can be true and still leave that open.

Then do the same for the pictures, on a sheet of stills from the whole film: what does each color, shape and order mean here, and
does it mean that in every other scene? Rainbow is the reference, grey is off it, red is a skip, gold is a gene.

A listener can't look back, so each sentence names its nouns again. The `anti-ai-writing-tropes` skill has the
full checklist, and `scan.sh` finds only part of what it lists.

- **Name the noun, not "it" or "one".** "The two tiles are 51 kilobytes", for "They are 51 kilobytes"
- **Name who acts.** "gfa-to-tabix writes a note in both tiles", for "both tiles get a note"
- **One word for one thing.** A route is a *haplotype*'s, one of a person's two copies, and never a "chromosome"'s.
  Say what a viewer wants, "a region can span several tiles",
  and not "a route crosses a cut", which asks them to recall an earlier slide. An *edge* is a link in a graph, so the word isn't used.
  Everything has a *position on the reference*, never a place on a "ruler"
- **One point a scene, taken in at a glance.** One size on screen at a time, one route where one is enough, and no mark that
  the narrator or a label doesn't explain. The film opens on the idea, shows JBrowse only at the end, and stays at about five minutes
- **Small numbers.** The tiles and the parts of a route on screen count from 1. The file counts parts along the whole
  chromosome, so its numbers there are 377 and 378
- **Pictures follow words.** `says(line, words)` in `web/film.js` is when those words are said, and fails where the line no
  longer has them

## Graph data used to count copies

- **Who jumps,** and which stretch of each contig to read: the jump's own length to each side, or 20 to 60 kb if that is
  more. A copy further off, or on another contig, is not seen
- **Nothing else.** It counts 31-letter words in the assembly's own bases, and takes no gene list. HPRC's CAT gene lists
  were projected through a Minigraph-Cactus graph, so agreeing with them is no outside check
- **An assembly can be wrong.** One that folds two copies into one reads as a loss
- **A diverged copy has fewer of the words.** Two chromosomes with an older form of UGT2B17 have half of them, and count
  as having it

## Left out of the films

- Why a tile covers 65,536 letters. The number is not BGZF's block limit of 65,536 bytes: a tile at RHD is 170 to 215 KB of text, several blocks
- How a tile stores routes as numbered detours, a piece that crosses a cut (it stays whole, in the tile where it starts), and
  that the tiles leave out the DNA letters. The film does say that routes off the reference are left out, 0.0044% of the graph's
  path bp (`docs/walks-container/writer/README.md`)
- The pangenome page, which reads its rows from the file of paths without small changes and not from tiles
- The place of a tile's note, which lies beside the tile in the file. The film draws the note in the tile
- A detour with an open end: a route can start or stop off the reference, as 1 of 1,260 detours in tile 1 and 1 of 1,554 in tile 2 do
- The widths of the detours' arcs. The 89 places with more than two letters of DNA off the reference have an arc, taller for more
  DNA, and nearly all would be narrower than a pixel. The other 2,631 are nubs on the reference
- How the plugin folds small differences away before it draws, with [graph-fold](https://github.com/GMOD/graph-fold). A line on
  screen in the JBrowse scene names the library
- That the hosted HPRC Tabix file is of another form of the graph, with other piece numbers than the walk file's. So the scenes
  on why there are two files have made-up graphs of nine and five pieces. The rows, the rows a query returns and the numbered
  differences are those of gfa-to-tabix 6.9.0 and `tabix` for these graphs. The film counts differences from 1, and the file from 0
- That a tabix file with each route's row at the stretch it covers would take a browser eight times the data at RHD. The cause is
  the way of filing and @gmod/tabix, which requests a whole bin, so it is no reason for a separate file: a tabix file cut and
  indexed by tile takes as little as the walk file (`docs/adr/0010-walks-unit-table.md`)
- The size of the Tabix file's blocks. The lines on its bar are not to scale
- Sizes in numbers. The bars for a first view of RHD are to scale: 478 KB of index and 50 KB of rows from a tabix file arranged by
  tile, and 199 KB and 51 KB from the walk file (`docs/walks-container/tabix-by-tile/`). RHD's two tiles are 51 KB of a 1.6 GB walk file, and "the index" is its `.idx` and chromosome 1's table together, 199 KB
- The byte ranges of a read from the Tabix file. The film shows those for the walk file, which JBrowse reads to draw RHD
- Satellite tiles, the node and link index, the coarse graph that a tube map is drawn from, `from-gaf`, and reads
- Repeats, where the reference passes one piece twice. This graph has none on GRCh38 (`revisited:i:0`)
