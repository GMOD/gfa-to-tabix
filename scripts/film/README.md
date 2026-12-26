# The film: a genome graph in a genome browser

- **In:** the hosted human walk file and coarse tier, the C4 files of jb2hubs' human page, two pictures of the live
  viewer, and the words in `narration.json`
- **Out:** a narrated 1080p video of about three minutes

It follows RHD from the graph to JBrowse, then shows C4's copies as a loop and as rows.

## How it is made

The shapes, counts and byte ranges come from running the released tools on the hosted files. `web/film.js` says when and
how they move. Every frame is a function of its time, so `render.mjs` splits the film among several Chromes.

| Script | What it does |
|---|---|
| `trace-file.mjs` | logs the reads @gmod/gfa-tabix makes for RHD, and decodes the tiles they return |
| `trace-drawing.mjs` | takes the graph's layout, folds and changes from @jbrowse/bandage-core |
| `trace-tier.mjs` | reads the coarse tier around RHD |
| `trace-c4.mjs` | lays out C4's loop, and finds each path in its assembly by its bases |
| `shoot-live.mjs` | takes a picture of a live page once it stops changing |
| `narrate.py` | voices `narration.json` with Kokoro, and writes when each line starts |
| `check-words.mjs` | fails where the narrator says a number the data does not have |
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

- `web/fonts/next.woff2` is Instrument Sans, from `@fontsource-variable/instrument-sans`
- `shots/` holds two pictures: RHD in JBrowse in a 1440 by 920 window at 1.5 pixels to one, and the rows of the C4 page
  at 2 to one. `SHOT` in `web/film.js` has where the first draws the ends of the deletion, so a new picture needs new
  places
- To reword a line, edit `narration.json` and run the last three commands. Only changed lines are voiced again

## What it leaves out

- Satellite tiles, the node and link index, `from-gaf`, and reads
- C4's loop is from a pggb graph of 24 chromosomes, which merges the copies. The walk file's graph does not
