# A tabix file of routes, arranged two ways, against the walk file

[Why not just Tabix?](../../why-not-tabix.md) quotes these results.

- **In:** the tiles at chr1:16-34 Mb of the hosted HPRC v2.1 walk file on GRCh38
- **Out:** the bytes a browser's readers fetch for RHD (chr1:25,265,419-25,335,744), and the median over 100 random windows
  of 1 kb in chr1:18-31 Mb
- **Same rows in every file:** each query's count of rows that overlap the window is compared with a scan of all the rows
- **Index files** are counted apart, in `index-size.txt`
- **Not counted:** the walk file's `departures` units, which are 2,947 bytes at RHD

`npm install @gmod/tabix@3.13.4 generic-filehandle2` here, then, with bgzip and tabix on PATH:

```bash
node rows.mjs && python3 -I by-tile.py && node measure.mjs > results.txt
python3 -I tabix-command.py > tabix-command.txt   # needs strace
python3 -I index-size.py > index-size.txt         # needs 2 GB of disk for a minute
python3 -I index-size.py check
```

| File | What it does |
|---|---|
| `rows.mjs` | downloads the tiles and writes their rows to `rows.bed`, and the tiles' sizes to `tiles.json` |
| `by-tile.py` | writes `own.bed.gz`, each row at the stretch it covers with a `.tbi`, and `tile.bed.gz`, each row at its tile's 64 kb square with BGZF blocks cut at tile edges and a `.csi` of 64 kb leaf bins |
| `measure.mjs` | queries both with @gmod/tabix as released, and with `clampChunkEnds` changed to end a fetch before a block that a chunk only touches |
| `tabix-command.py` | the bytes that the `tabix` command reads from both, as local files |
| `index-size.py` | what each design loads before the first region. It lays out the whole genome's 47,440 tiles as filler of each tile's compressed size, for `tabix` to index. `check` does so for the tiles of `tile.bed.gz`: 2,987 bytes of index, against 2,997 from the real rows |
