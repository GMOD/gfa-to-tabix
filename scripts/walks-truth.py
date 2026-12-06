#!/usr/bin/env python3
"""walks-truth.py: score a --walks file against alignments of its haplotypes
to its reference, and measure what a window costs to read.

  walks-truth.py lift ALIGN.paf.gz SEQ [SEQ ...] > lift.tsv
      Keeps the alignments onto the named reference sequences (PanSN names,
      e.g. GRCh38#0#chr22) and cuts each at indels of --gap bp or more into
      blocks: query, qstart, qend, target, tstart, tend, strand.

  walks-truth.py score lift.tsv WALKS [--haps H,H,...] [--regions R.tsv]
      For each haplotype path in both, compares where its pieces are filed
      with where their bases align. A window over tile c, [c, c + tile),
      reads every tile whose extent overlaps it (walk format 8), so a piece
      in tile f is visible where its bases align, at c, when f's extent
      overlaps c's stretch. It prints:
        placement  aligned piece bp visible where they align, and the same
                   over query bases counted once (the truth maps a base to
                   several copies in segmental duplications)
        piece      pieces with aligned bases, and the share of them with some
                   aligned bases visible where filed
        recall     (haplotype, tile) pairs holding --present aligned bp that
                   a window there sees: "listed" when any piece of the
                   haplotype is in a tile it reads, "strict" when such a
                   piece's own bases align into the tile
        lost       strict misses by whether the pair's aligned bases sit in
                   pieces filed out of reach (elsewhere) or in none (absent)
        pieces     pieces per filed (haplotype, tile) pair: 1 when each
                   haplotype enters each tile once
      R.tsv (name, sequence, start, end) repeats the figures per region.

  walks-truth.py rebuild WALKS GFA [--shards N] [--jobs K]
      Rebuilds every W or P line from the file and compares it with the GFA,
      step for step: the file holds exactly the lines with a step on a node
      of the reference's own lines (0 bp segments dropped), each line's
      pieces, walk rows decoded by the spec's rules and abridged pieces from
      their detail units, are numbered from 0 and start where the piece
      before ends, and joined they give the line's handles exactly; the
      reference's own lines likewise from their ref rows, lengths included.
      Each abridged row agrees with its piece in the detail unit it names:
      its hapOffset is the walk row's, where the piece starts on its contig,
      its nsteps all the piece's steps, and its start end the span of the
      piece's steps on R. Each abridged row has one
      blocks row, in its tile's blocks unit, whose list and start end state
      exactly what the piece's decoded steps make: each run of steps off R as
      its bp, leading and trailing ones included, and each block, a maximal
      run of consecutive steps on R, each beginning where the last ended on
      R, one way, with no step off R between. Each length a nodes row
      states is its segment's in the GFA. The #walks line's graph:Z: is the
      hash of the GFA's S lines that the node and link index states, and its
      leftout:i: the number of W or P lines with a step that visit no node
      of the reference's own lines. The reference's own lines are those of
      the paths the file's ref rows are cut from, each of which the
      #reference line's sample must name. Prints each line, abridged row or blocks
      row that differs, and each of those tags, and exits 1 if any does. The GFA can be gzip. One read
      of it takes each segment's length and the reference's nodes; --shards
      splits the paths by their names' hash, and each further read feeds
      the lines of --jobs shards to a process per shard, which holds only
      its shard's pieces, so a genome's file is checked in 1 + N/K reads,
      rounded up.

  walks-truth.py cost WALKS
      Per window of one tile at each tile's start: the walk rows and steps of
      the tiles it reads, and the compressed bytes of those tiles and of the
      departure blocks it reads, from the unit tables, against the readers'
      budgets (8 MB, 32 M steps read).

Each piece's bp is its steps' lengths, from its walk row decoded by the
spec's rules, in its tile or, for an abridged piece, its detail record.
`score` streams the walk file; `cost` reads its units by offset.
"""

import argparse
import bisect
import gzip
import hashlib
import os
import re
import shutil
import subprocess
import sys
import traceback
import zlib
from array import array
from collections import defaultdict

CIGAR = re.compile(rb"(\d+)([=XIDM])")
TAG = re.compile(r"[A-Za-z][A-Za-z0-9]*:[A-Za-z]:[^\t]*")
ROWS = {"tile": ("ref", "nodes", "route", "walk", "abridged"), "departures": ("departure",),
        "detail": ("nodes", "route", "walk"), "blocks": ("blocks",)}
FNV_OFFSET, FNV_PRIME, MASK = 0xcbf29ce484222325, 0x100000001b3, (1 << 64) - 1
LEFT_OUT = "left out by shard\t"
BYTE_BUDGET = 8 << 20
STEP_BUDGET = 32_000_000


def lift(args):
    want = {s.encode() for s in args.seqs}
    out = sys.stdout
    with gzip.open(args.paf, "rb") as f:
        for line in f:
            cols = line.split(b"\t", 12)
            if cols[5] not in want:
                continue
            q, qs, qe, strand, t, ts = cols[0], int(cols[2]), int(cols[3]), cols[4], cols[5], int(cols[7])
            cg = next((c[5:] for c in line.rstrip(b"\n").split(b"\t")[12:] if c.startswith(b"cg:Z:")), None)
            if cg is None:
                continue
            forward = strand == b"+"
            qpos = qs if forward else qe
            tpos = ts
            block = None

            def flush():
                if block and block[1] != block[0]:
                    a, b, ta, tb = block
                    lo, hi = (a, b) if forward else (b, a)
                    out.write(f"{q.decode()}\t{lo}\t{hi}\t{t.decode()}\t{ta}\t{tb}\t{'+' if forward else '-'}\n")

            for n, op in CIGAR.findall(cg):
                n = int(n)
                if op in b"=XM":
                    step = n if forward else -n
                    if block is None:
                        block = [qpos, qpos + step, tpos, tpos + n]
                    else:
                        block[1] = qpos + step
                        block[3] = tpos + n
                    qpos += step
                    tpos += n
                else:
                    big = n >= args.gap
                    if big:
                        flush()
                        block = None
                    if op == b"I":
                        qpos += n if forward else -n
                    else:
                        tpos += n
                    if not big and block is not None:
                        block[1] = qpos
                        block[3] = tpos
            flush()


class Truth:
    """Aligned blocks of one query contig, sorted by query start."""

    def __init__(self):
        self.blocks = []

    def finish(self):
        self.blocks.sort()
        self.starts = [b[0] for b in self.blocks]
        self.longest = max((b[1] - b[0] for b in self.blocks), default=0)

    def spans(self, lo, hi):
        """(qa, qb, target, ta, tb) for each block's share of query lo..hi."""
        k = bisect.bisect_left(self.starts, lo - self.longest)
        while k < len(self.blocks) and self.blocks[k][0] < hi:
            qs, qe, t, ts, te, forward = self.blocks[k]
            k += 1
            a, b = max(lo, qs), min(hi, qe)
            if a >= b:
                continue
            if forward:
                yield a, b, t, ts + (a - qs), ts + (b - qs)
            else:
                yield a, b, t, ts + (qe - b), ts + (qe - a)


def read_lift(path, names):
    truth = defaultdict(Truth)
    with open(path) as f:
        for line in f:
            q, qs, qe, t, ts, te, strand = line.rstrip("\n").split("\t")
            if q in names:
                truth[q].blocks.append((int(qs), int(qe), t, int(ts), int(te), strand == "+"))
    for t in truth.values():
        t.finish()
    return truth


def tile_of(line):
    return int(re.search(r"tile:i:(\d+)", line).group(1))


def handles(field, prev=0):
    out = []
    for token in [] if field == "." else field.split(","):
        prev += int(token) >> 1
        out.append(2 * prev + (int(token) & 1))
    return out, prev


class Tile:
    """A tile's R, routes and route interior lengths, to decode its walk rows."""

    def __init__(self):
        self.refs, self.routes, self.nodes, self.prev, self.abridged = [], [], {}, 0, False

    def add(self, c):
        if c[3] == "ref":
            self.refs.append((int(c[6]), handles(c[9])[0], [int(x) for x in c[10].split(",")]))
        elif c[3] == "nodes":
            ids = [0]
            for d in c[4].split(","):
                ids.append(ids[-1] + int(d))
            self.nodes.update(zip(ids[1:], (int(x) for x in c[5].split(","))))
        elif c[3] == "route":
            ends = []
            for field in c[4:7]:
                hs, self.prev = handles(field, self.prev)
                ends.append(hs)
            self.routes.append((ends[0][0] if ends[0] else None, ends[1], ends[2][0] if ends[2] else None))
        elif c[3] == "abridged":
            self.abridged = True

    def index(self):
        self.h, self.len, self.off = [], [], []
        for start, hs, lens in sorted(self.refs):
            self.h += hs
            self.len += lens
            for n in lens:
                self.off.append(start)
                start += n
        self.occ = defaultdict(list)
        for i, h in enumerate(self.h):
            self.occ[h >> 1].append(i)
        return self

    def detail(self):
        """A detail record of this tile: its R, with routes of its own."""
        d = Tile()
        if not hasattr(self, "h"):
            self.index()
        d.h, d.len, d.off, d.occ = self.h, self.len, self.off, self.occ
        return d

    def bp(self, c):
        return sum(self.len[i] if i is not None else self.nodes[h >> 1] for h, i in self.steps(c))

    def nearest(self, node, i):
        """The position of `node` in R nearest position i, the later on a tie."""
        return min(reversed(self.occ[node]), key=lambda j: abs(j - i))

    def steps(self, c):
        """A walk row's steps as (handle, position in R or None), by the spec's decoding rules."""
        nsteps = int(c[8])
        start, _, k = c[9].partition("@")
        choices = []
        prev = 0
        for token in [] if c[10] == "." else c[10].split(","):
            token, _, exit_k = token.partition("@")
            token, _, entry_k = token.partition(":")
            prev += int(token) >> 1
            choices.append((prev, int(token) & 1, entry_k, exit_k))

        def oriented(rid, flip):
            e, inter, x = self.routes[rid]
            return (x ^ 1 if x is not None else None, [g ^ 1 for g in reversed(inter)],
                    e ^ 1 if e is not None else None) if flip else (e, inter, x)

        def along(i, h):
            j = i + 1 if self.h[i] == h else i - 1
            if not 0 <= j < len(self.h):
                raise ValueError(f"a step off the end of R from position {i}")
            return (j, self.h[j]) if j > i else (j, self.h[j] ^ 1)

        out = []
        if choices and oriented(*choices[0][:2])[0] is None:
            out = [(g, None) for g in oriented(*choices[0][:2])[1]]
            choices = choices[1:]
        h = int(start)
        i = self.occ[h >> 1][int(k) if k else 0]
        out.append((h, i))
        for rid, flip, entry_k, exit_k in choices:
            e, inter, x = oriented(rid, flip)
            target = self.occ[e >> 1][int(entry_k)] if entry_k else None
            while (i != target) if entry_k else (h != e):
                i, h = along(i, h)
                out.append((h, i))
            out += [(g, None) for g in inter]
            if x is None:
                break
            i, h = (self.occ[x >> 1][int(exit_k)] if exit_k else self.nearest(x >> 1, i)), x
            out.append((h, i))
        while len(out) < nsteps:
            i, h = along(i, h)
            out.append((h, i))
        return out


def untagged(c, fixed):
    """A row's columns less the tags, NAME:T:value, after its fixed ones."""
    return c[:fixed] + [x for x in c[fixed:] if not TAG.fullmatch(x)]


def digest(handles, lengths=None):
    return hashlib.blake2b(array("q", handles).tobytes() + (array("q", lengths).tobytes() if lengths else b""),
                           digest_size=16).digest()


class Piece:
    """One row's piece: its line, where it lies, its bp and a digest of its handles
    (and lengths, for a ref row), or why it couldn't be decoded."""

    def __init__(self, c, seq, tile, handles=(), bp=0, lengths=None, error=None):
        self.line = (c[4], int(c[5]))
        self.offset, self.piece, self.nsteps, self.seq, self.tile = int(c[6]), int(c[7]), int(c[8]), seq, tile
        self.bp, self.ref, self.error = bp, lengths is not None, error
        self.decoded, self.ends = len(handles), (handles[0], handles[-1]) if handles else None
        self.digest = digest(handles, lengths)
        self.detail = self.blocks = None

    def key(self):
        return (self.line, self.offset, self.piece)


def blocks(steps, lens, tile):
    """A detail piece as its blocks row states it, start, end and list, or
    None with no step on R. The list gives the piece in path order: a run of
    steps off R as its bp, and a block, a maximal run of consecutive steps on
    R, each beginning where the last ended on R, one way, with no step off R
    between, as <d><+|-><len>: d where it begins on R less where the block
    before ended, or less 0; + along R, - against; len its bp."""
    parts = []
    for (h, i), n in zip(steps, lens):
        last = parts[-1] if parts else None
        if i is None:
            if isinstance(last, int):
                parts[-1] += n
            else:
                parts.append(n)
        else:
            begin, end = (tile.off[i], tile.off[i] + n) if tile.h[i] == h else (tile.off[i] + n, tile.off[i])
            if isinstance(last, list) and last[1] == begin and (last[0] < last[1]) == (begin < end):
                last[1] = end
            else:
                parts.append([begin, end])
    tokens, at = [], 0
    for part in parts:
        if isinstance(part, int):
            tokens.append(str(part))
        else:
            tokens.append(f"{part[0] - at}{'+' if part[0] < part[1] else '-'}{abs(part[1] - part[0])}")
            at = part[1]
    on = [part for part in parts if isinstance(part, list)]
    return (min(min(part) for part in on), max(max(part) for part in on), ",".join(tokens)) if on else None


class Summary:
    """An abridged row: its span on R, its hapOffset, nsteps, hapBp and the
    detail record it names, or how many columns it has where they aren't
    eleven."""

    def __init__(self, c, cs):
        c = untagged(c, 11)
        self.line, self.piece, self.tile = (c[4], int(c[5])), int(c[7]), (c[0], cs)
        self.span, self.offset, self.nsteps = (int(c[1]), int(c[2])), int(c[6]), int(c[8])
        self.bp, self.detail, self.error = (int(c[9]), int(c[10]), None) if len(c) == 11 else (None, None, f"{len(c)} columns, not eleven")


def row_kind(line):
    c = line.split("\t", 4)
    return c[3] if len(c) > 3 else None


def walk_rows(path, keep, segments=None):
    """Pieces by path, for the paths `keep` takes, sorted by hapOffset: walk
    rows decoded, abridged pieces from their detail records; the reference's
    own pieces by path, from the ref rows; the abridged rows by path; the
    blocks rows by line and piece, each with its unit's sequence and name;
    the reference sample; each tile's extent by (seq, tile start); the tile
    size; and, given the GFA's segments' lengths, each node a nodes row gives another
    length than its segment's; and each `#unit` or `#entry` line with a
    column more or fewer than its fixed ones, and each row of a kind its
    unit doesn't hold. Holds a tile's R past the tile only where it has abridged rows,
    and only until its sequence's units end, as its detail units come after
    the sequence's tiles and before its table."""
    rows, refs, abridged, listed = defaultdict(list), defaultdict(list), defaultdict(list), defaultdict(list)
    extents, size, tiles, reference, unlike, malformed = {}, None, {}, None, [], []
    unit = filed = detail = listing = kind = None
    with gzip.open(path, "rt", encoding="utf-8", errors="surrogateescape") as f:
        for line in f:
            if line.startswith("#walks"):
                size = tile_of(line)
            if line.startswith("#reference\t"):
                reference = line.rstrip("\n").split("\t")[1]
            fixed = {"#unit": 6, "#entry": 8}.get(line.split("\t", 1)[0])
            if fixed and line.count("\t") + 1 != fixed:
                malformed.append(f"a line with a tag or a column missing: {clipped(line.rstrip())}")
            if line.startswith("#unit\t"):
                c = line.rstrip("\n").split("\t")
                kind = c[4]
                if filed in tiles and not tiles[filed].abridged:
                    del tiles[filed]
                if c[4] == "table":
                    tiles = {}
                unit = filed = detail = listing = None
                if c[4] == "blocks":
                    listing = (c[1], c[5])
                elif c[4] == "tile":
                    filed = (c[1], int(c[5]))
                    extents[filed] = (int(c[2]), int(c[3]))
                    unit = tiles[filed] = Tile()
                elif c[4] == "detail":
                    cs, d = c[5].split(":")
                    filed, detail = (c[1], int(cs)), int(d)
                    if filed in tiles:
                        unit = tiles[filed].detail()
                    else:
                        malformed.append(f"{c[1]}: detail unit {c[5]} before its tile, or of no tile with abridged rows")
                continue
            if line[0] != "#" and kind in ROWS and row_kind(line) not in ROWS[kind]:
                malformed.append(f"a row of a kind a {kind} unit doesn't hold: {clipped(line.rstrip())}")
                continue
            if line[0] != "#" and listing is not None:
                c = line.rstrip("\n").split("\t")
                if c[3] == "blocks" and keep(c[4]):
                    listed[((c[4], int(c[5])), int(c[6]))].append((listing, int(c[1]), int(c[2])) + tuple(untagged(c, 8)[7:]))
            if line[0] == "#" or unit is None:
                continue
            c = line.rstrip("\n").split("\t")
            if c[3] == "ref":
                lengths = [int(x) for x in c[10].split(",")]
                if keep(c[4]):
                    refs[c[4]].append(Piece(c, c[0], filed[1], handles(c[9])[0], sum(lengths), lengths))
            if c[3] != "walk":
                unit.add(c)
            if c[3] == "nodes" and segments is not None:
                ids = [0]
                for d in c[4].split(","):
                    ids.append(ids[-1] + int(d))
                unlike += [(c[0], filed[1], detail, n, int(x), segments[n] - 1) for n, x in zip(ids[1:], c[5].split(","))
                           if int(x) != segments[n] - 1]
            if c[3] in ("walk", "abridged") and keep(c[4]):
                if not hasattr(unit, "h"):
                    unit.index()
                if c[3] == "abridged":
                    abridged[c[4]].append(Summary(c, filed[1]))
                else:
                    try:
                        steps = unit.steps(c)
                        lens = [unit.len[i] if i is not None else unit.nodes[h >> 1] for h, i in steps]
                        piece = Piece(c, c[0], filed[1], [h for h, _ in steps], sum(lens))
                        if detail is not None:
                            piece.detail, piece.blocks = detail, blocks(steps, lens, unit)
                    except (KeyError, IndexError, ValueError) as e:
                        piece = Piece(c, c[0], filed[1], error=f"{type(e).__name__}: {e}")
                    rows[c[4]].append(piece)
    by_key = lambda ps: sorted(ps, key=Piece.key)
    return ({n: by_key(ps) for n, ps in rows.items()}, {n: by_key(ps) for n, ps in refs.items()},
            dict(abridged), dict(listed), reference, extents, size, unlike, malformed)


def union(intervals):
    total, end = 0, -1
    for a, b in sorted(intervals):
        if b > end:
            total += b - max(a, end)
            end = b
    return total


def pct(a, b):
    return f"{100 * a / b:.2f}%" if b else "-"


def score(args):
    reference_of(args.walks)
    haps = set(args.haps.split(","))
    pieces, _, _, _, _, extents, size, _, _ = walk_rows(args.walks, lambda name: listed_under(name) in haps)
    broken = [p for ps in pieces.values() for p in ps if p.error]
    if broken:
        sys.exit(f"{len(broken)} walk rows don't decode, the first {broken[0].line} piece {broken[0].piece}: {broken[0].error}")
    truth = read_lift(args.lift, set(pieces))
    regions = []
    if args.regions:
        for line in open(args.regions):
            if line.strip() and line[0] != "#":
                n, s, a, b = line.split()[:4]
                regions.append((n, s, int(a), int(b)))

    def region_of(seq, cs):
        return next((n for n, s, a, b in regions if s == seq and a < cs + size and cs < b), "elsewhere")

    def visible(seq, filed, tseq, tc):
        lo, hi = extents[(seq, filed)]
        return seq == tseq and lo < tc + size and hi > tc

    total = defaultdict(int)
    by_region = defaultdict(lambda: defaultdict(int))
    for name, ps in pieces.items():
        t = truth.get(name)
        if t is None:
            total["paths without alignments"] += 1
            total["pieces without alignments"] += len(ps)
            continue
        total["paths"] += 1
        filed = defaultdict(set)
        present = defaultdict(int)
        seen_from = defaultdict(int)
        for piece in ps:
            off, seq, cs, bp = piece.offset, piece.seq, piece.tile, piece.bp
            filed[seq].add(cs)
            aligned = near = 0
            any_q, near_q = [], []
            for a, b, tseq, ta, tb in t.spans(off, off + bp):
                c = ta - ta % size
                while c < tb:
                    n = min(tb, c + size) - max(ta, c)
                    present[(tseq, c)] += n
                    aligned += n
                    if visible(seq, cs, tseq, c):
                        near += n
                        seen_from[(tseq, c)] += n
                    c += size
                any_q.append((a, b))
                if any(visible(seq, cs, tseq, c) for c in range(ta - ta % size, tb, size)):
                    near_q.append((a, b))
            for d in (total, by_region[region_of(seq, cs)]):
                d["pieces"] += 1
                d["piece bp"] += bp
                d["aligned bp"] += aligned
                d["visible bp"] += near
                d["query bp"] += union(any_q)
                d["visible query bp"] += union(near_q)
                d["aligned pieces"] += aligned > 0
                d["visible pieces"] += near > 0
        for (tseq, c), n in present.items():
            if n < args.present:
                continue
            listed = any(visible(tseq, f, tseq, c) for f in filed[tseq])
            strict = seen_from[(tseq, c)] > 0
            for d in (total, by_region[region_of(tseq, c)]):
                d["recall pairs"] += 1
                d["recall listed"] += listed
                d["recall strict"] += strict
                if not strict:
                    d["lost elsewhere"] += 1
        for seq, tiles in filed.items():
            for cs in tiles:
                by_region[region_of(seq, cs)]["filed pairs"] += 1
                total["filed pairs"] += 1

    def report(d, label):
        print(f"  {label:16} placement {pct(d['visible bp'], d['aligned bp']):>7} once {pct(d['visible query bp'], d['query bp']):>7}"
              f" | piece {pct(d['visible pieces'], d['aligned pieces']):>7} of {d['aligned pieces']}"
              f" | recall listed {pct(d['recall listed'], d['recall pairs']):>7} strict {pct(d['recall strict'], d['recall pairs']):>7}"
              f" of {d['recall pairs']}, lost elsewhere {d['lost elsewhere']}"
              f" | pieces {d['pieces'] / max(d['filed pairs'], 1):.2f} per pair")

    print(f"{args.walks}: tile {size}; {total['paths']} haplotype paths scored; "
          f"{total['paths without alignments']} without alignments hold {total['pieces without alignments']} pieces; "
          f"{pct(total['aligned bp'], total['piece bp'])} of scored piece bp align")
    report(total, "all")
    for n, *_ in regions:
        report(by_region[n], n)
    report(by_region["elsewhere"], "elsewhere")


def cost(args):
    reference_of(args.walks)
    data = open(args.walks, "rb")

    def unit(offset, length):
        data.seek(int(offset))
        return gzip.decompress(data.read(int(length))).decode().splitlines()[1:]

    directory = [line.split("\t") for line in open(args.walks + ".idx").read().splitlines()]
    size = tile_of("\t".join(directory[0]))
    units = []
    for seq, offset, length in (c for c in directory[1:] if not c[0].startswith("#")):
        for entry in unit(offset, length):
            _, _, lo, hi, kind, _, at, n = entry.split("\t")
            rows = steps = 0
            if kind == "tile":
                for line in unit(at, n):
                    c = line.split("\t", 9)
                    if c[3] == "walk":
                        rows += 1
                        steps += int(c[8])
            if kind in ("tile", "departures"):
                units.append((seq, int(lo), int(hi), kind, int(n), rows, steps))
    by_seq = defaultdict(list)
    for u in units:
        by_seq[u[0]].append(u)
    windows = []
    for seq, us in by_seq.items():
        for _, lo, _, kind, *_ in us:
            if kind != "tile":
                continue
            cs = lo - lo % size
            read = [u for u in us if u[1] < cs + size and u[2] > cs]
            windows.append((sum(u[4] for u in read), sum(u[6] for u in read), sum(u[5] for u in read), seq, cs))
    windows.sort()

    def q(i, p):
        return sorted(w[i] for w in windows)[min(len(windows) - 1, int(p * len(windows)))]

    print(f"{args.walks}: tile {size}; {len(windows)} windows of one tile")
    for i, label in ((2, "walk rows"), (0, "gz bytes"), (1, "steps")):
        print(f"  {label:10} median {q(i, 0.5):>12,}  p90 {q(i, 0.9):>12,}  p99 {q(i, 0.99):>12,}  max {q(i, 1):>14,}")
    print(f"  windows over {BYTE_BUDGET >> 20} MB: {sum(w[0] > BYTE_BUDGET for w in windows)}; "
          f"over {STEP_BUDGET // 1_000_000} M steps: {sum(w[1] > STEP_BUDGET for w in windows)}")
    for w in windows[-args.top:][::-1]:
        print(f"    {w[3]}:{w[4]}  {w[0]:,} gz bytes  {w[1]:,} steps  {w[2]:,} walk rows")


class ByNode:
    """A number per node id, 0 until set, held in pages: a genome's 140 M ids
    cost their bytes, and one id near 2^31 costs one page."""

    def __init__(self, code):
        self.code, self.pages = code, {}
        self.blank = bytes(array(code).itemsize << 16)

    def __setitem__(self, node, value):
        page = self.pages.get(node >> 16)
        if page is None:
            page = self.pages[node >> 16] = array(self.code, self.blank)
        page[node & 65535] = value

    def __getitem__(self, node):
        page = self.pages.get(node >> 16)
        return page[node & 65535] if page is not None else 0


def gfa_bytes(path):
    """The GFA's lines as bytes, gunzipped when it is gzip, by pigz where
    there is one."""
    with open(path, "rb") as f:
        gz = f.read(2) == b"\x1f\x8b"
    if gz and shutil.which("pigz"):
        with subprocess.Popen(["pigz", "-dc", path], stdout=subprocess.PIPE, bufsize=1 << 24) as proc:
            yield from proc.stdout
        if proc.returncode:
            sys.exit(f"pigz -dc {path} exited {proc.returncode}")
    else:
        with (gzip.open if gz else open)(path, "rb") as f:
            yield from f


NUMBER = "([0-9]{1,19})"
COLON = re.compile("(.*):" + NUMBER + "-" + NUMBER, re.S)
BRACKET = re.compile(r"(.*)\[" + NUMBER + "(?:-" + NUMBER + r")?\]", re.S)
FOURTH = re.compile("([^#]*#[^#]*#[^#]*)#" + NUMBER, re.S)


class Refused(ValueError):
    pass


def read_p_name(text, bp):
    """A P line's path and where the line starts on it, from its name and
    its steps' bp, by the three steps of walks-writer.md's Path names: from
    the right, a `:a-b` the steps span, a `[s]` or `[s-e]`, a fourth `#`
    field of digits, the starts summed. Raises Refused where the tool
    refuses the line."""
    start = 0
    colon = COLON.fullmatch(text)
    cut = bool(colon) and 0 < int(colon.group(3)) - int(colon.group(2)) == bp
    if cut:
        text, start = colon.group(1), int(colon.group(2))
    bracket = BRACKET.fullmatch(text)
    if bracket:
        if not cut and bracket.group(3) is not None and int(bracket.group(3)) - int(bracket.group(2)) != bp:
            raise Refused("end")
        text, start = bracket.group(1), start + int(bracket.group(2))
    fourth = FOURTH.fullmatch(text)
    if fourth:
        text, start = fourth.group(1), start + int(fourth.group(2))
    if not text:
        raise Refused("empty")
    return text, start


def listed_under(path):
    """What `#haplotype` lists a path under: sample#haplotype where its name
    has three fields or more, its sample where it has fewer."""
    fields = path.split("#")
    return "#".join(fields[:2]) if len(fields) > 2 else fields[0]


def check_p_names():
    """read_p_name and listed_under against the table every reader of P line
    names shares; exits where they differ."""
    table = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../docs/walks-container/dialect/p-names.tsv")
    with open(table, encoding="utf-8") as f:
        rows = [line.rstrip("\n").split("\t") for line in f][1:]
    for name, bp, path, start, under in rows:
        try:
            read = read_p_name(name, int(bp))
            got = (read[0], str(read[1]), listed_under(read[0]))
        except Refused as why:
            got = ("refused", str(why), ".")
        if got != (path, start, under):
            sys.exit(f"walks-truth.py: reads P line name {name!r} of {bp} bp as {got}, p-names.tsv says {(path, start, under)}")


def written(line):
    """A W line's sample#haplotype#contig, or a P line's name as written."""
    c = line.split(b"\t", 5)
    return (b"#".join(c[1:4]) if line[:1] == b"W" else c[1]).decode("utf-8", "surrogateescape")


def name_of(line, lengths):
    """A W or P line's path and start. A P line's steps are summed only
    where its name ends in a range, which alone makes its bp matter."""
    if line[:1] == b"W":
        return written(line), int(line.split(b"\t", 5)[4])
    text = written(line)
    ranged = COLON.fullmatch(text) or BRACKET.fullmatch(text)
    stored = [lengths[h >> 1] for h in steps_of(line)] if ranged else []
    if 0 in stored:
        raise KeyError(f"{text} steps on a segment with no S line")
    return read_p_name(text, sum(n - 1 for n in stored))


def steps_of(line):
    c = line.rstrip(b"\r\n").split(b"\t")
    if c[0] == b"W":
        ids = c[6].replace(b"<", b">").split(b">")[1:]
        strands = c[6].translate(None, b"0123456789")
        if len(ids) != len(strands):
            raise ValueError(f"{written(line)}: a walk that is not >id or <id steps")
        return [2 * int(x) + (s == 60) for x, s in zip(ids, strands)]
    return [2 * int(x[:-1]) + (x[-1:] == b"-") for x in c[2].split(b",")] if c[2] not in (b"*", b"") else []


def handles_of(line, lengths):
    """A W or P line's handles with 0 bp segments dropped."""
    hs = steps_of(line)
    stored = [lengths[h >> 1] for h in hs]
    if 0 in stored:
        raise KeyError(f"{written(line)} steps on segment {hs[stored.index(0)] >> 1}, which has no S line")
    return array("I", (h for h, n in zip(hs, stored) if n > 1))


def is_path(line):
    return line[:1] in (b"W", b"P") and line[1:2] == b"\t"


def segment_hash(name, length):
    """FNV-1a of a segment's id and its length, 8 bytes little-endian, which
    the graph:Z: of the node and link index sums over its S lines."""
    h = FNV_OFFSET
    for b in name + b"\xff" + length.to_bytes(8, "little"):
        h = ((h ^ b) * FNV_PRIME) & MASK
    return h


def reference_paths(path):
    """The paths a walk file's ref rows are cut from, its reference."""
    paths = set()
    with gzip.open(path, "rb") as f:
        for line in f:
            if line[:1] != b"#":
                c = line.split(b"\t", 5)
                if len(c) > 4 and c[3] == b"ref":
                    paths.add(c[4].decode("utf-8", "surrogateescape"))
    return paths


def gfa_nodes(path, reference):
    """Each segment's length plus 1, which nodes the lines of the paths in
    `reference` step on, and the graph:Z: of its S lines, from one read of
    the GFA: S lines and path lines may interleave, so these are complete
    only at its end."""
    lengths, on_reference, graph = ByNode("Q"), ByNode("B"), 0
    # P lines named with a range that begin with a reference path: whether
    # the name reads as that path waits on their steps' bp
    held = []
    for line in gfa_bytes(path):
        if line.startswith(b"S\t"):
            c = line.rstrip(b"\r\n").split(b"\t")
            length = len(c[2]) if c[2] != b"*" else int(next(t[5:] for t in c[3:] if t.startswith(b"LN:i:")))
            lengths[int(c[1])] = 1 + length
            graph = (graph + segment_hash(c[1], length)) & MASK
        elif is_path(line):
            name = written(line)
            if line[:1] == b"P" and (COLON.fullmatch(name) or BRACKET.fullmatch(name)):
                if any(name.startswith(p) for p in reference):
                    held.append(line)
            elif name_of(line, lengths)[0] in reference:
                for h in steps_of(line):
                    on_reference[h >> 1] = 1
    for line in held:
        if name_of(line, lengths)[0] in reference:
            for h in steps_of(line):
                on_reference[h >> 1] = 1
    return lengths, on_reference, f"{graph:016x}"


def walk_header(path):
    """A walk file's #walks line's tags, in any order, and its reference
    sample, from its header lines."""
    found = {}
    with gzip.open(path, "rt", encoding="utf-8", errors="surrogateescape") as f:
        for line in f:
            c = line.rstrip("\n").split("\t")
            if c[0] == "#unit" or not line.startswith("#"):
                break
            found.setdefault(c[0], c[1:])
    return found.get("#walks", []), found.get("#reference", [None])[0]


def reference_of(path):
    """The reference sample of a walk format 8 file; exits on any other format."""
    tags, reference = walk_header(path)
    tags = [t for t in tags if t.startswith("format:i:")]
    if tags != ["format:i:8"]:
        sys.exit(f"walks-truth.py: {path}: {' '.join(tags) or 'no format:i:'}, not walk format 8")
    return reference


def handle_text(h):
    return ("<" if h & 1 else ">") + str(h >> 1)


def clipped(text):
    return text if len(text) <= 80 else text[:77] + "..."


def check_shard(walks, shard, shards, lines, lengths, on_reference):
    """Compares the W or P lines of one shard, as they arrive, with the walk
    file's pieces of their paths; prints what differs and whether any does."""
    keep = lambda name: zlib.crc32(name.encode("utf-8", "surrogateescape")) % shards == shard
    rows, refs, abridged, listed, reference, _, _, unlike, malformed = walk_rows(walks, keep, lengths if shard == 0 else None)
    blocks_rows = sum(len(stated) for stated in listed.values())
    for name in abridged:
        rows.setdefault(name, [])
    held = defaultdict(list)
    for ps in list(rows.values()) + list(refs.values()):
        for p in ps:
            held[p.line].append(p)
    wrong_of_reference, wrong, expected, seen, left_out = [], malformed if shard == 0 else [], 0, set(), 0
    for seq, tile, detail, node, stated, length in unlike:
        wrong.append(f"{seq} tile {tile}{'' if detail is None else f' detail {detail}'}: its nodes row gives node {node} "
                     f"{stated} bp, the GFA {length if length >= 0 else 'no segment'}")
    for line in lines:
        name, start = name_of(line, lengths)
        want = list(handles_of(line, lengths))
        if not any(on_reference[h >> 1] for h in want):
            left_out += len(want) > 0
            continue
        faults = []
        expected += 1
        seen.add((name, start))
        ps = sorted(held.get((name, start), []), key=lambda p: p.piece)
        if not ps:
            faults.append("on the reference, with no rows")
        else:
            lens = [lengths[h >> 1] - 1 for h in want] if any(p.ref for p in ps) else None
            at, n = start, 0
            if [p.piece for p in ps] != list(range(len(ps))):
                faults.append(f"pieces numbered {[p.piece for p in ps]}")
            for p in ps:
                where = f"piece {p.piece} in tile {p.seq}:{p.tile}"
                if p.error:
                    faults.append(f"{where} doesn't decode: {p.error}")
                elif p.nsteps != p.decoded:
                    faults.append(f"{where} says {p.nsteps} steps and decodes to {p.decoded}")
                if p.offset != at:
                    faults.append(f"{where} starts at {p.offset}, the piece before ends at {at}")
                if not p.error and p.digest != digest(want[n:n + p.decoded], lens[n:n + p.decoded] if p.ref else None):
                    gfa = f"the GFA's steps {n} to {n + p.decoded} run {handle_text(want[n])} to {handle_text(want[min(n + p.decoded, len(want)) - 1])}" if n < len(want) else "the GFA's line has ended"
                    faults.append(f"{where} runs {handle_text(p.ends[0])} to {handle_text(p.ends[1])}, {gfa}")
                n += p.decoded
                at = p.offset + p.bp
            if n != len(want) and not faults:
                faults.append(f"{n} steps rebuilt, the GFA's line has {len(want)}")
        if faults:
            (wrong_of_reference if name in refs else wrong).append(f"{name} line at {start}: " + "; ".join(faults[:3]))
    wrong = wrong_of_reference + wrong
    for name, start in sorted(set(held) - seen):
        wrong.append(f"{name} line at {start}: rows for a line not on the reference, or not in the GFA")
    detailed = {(p.line, p.piece): p for ps in rows.values() for p in ps if p.detail is not None}
    summaries = [s for ss in abridged.values() for s in ss]
    for s in summaries:
        where = f"{s.line[0]} line at {s.line[1]}: abridged row of piece {s.piece} in tile {s.tile[0]}:{s.tile[1]}"
        p = detailed.get((s.line, s.piece))
        if s.error:
            wrong.append(f"{where} has {s.error}")
        elif p is None:
            wrong.append(f"{where} has no walk row in a detail unit")
        elif p.blocks is None:
            if not p.error:
                wrong.append(f"{where}: its walk row in detail unit {p.detail} has no step on R")
        else:
            differs = [(what, a, b) for what, a, b in (("start end", "%d %d" % s.span, "%d %d" % p.blocks[:2]), ("hapOffset", s.offset, p.offset),
                                                       ("nsteps", s.nsteps, p.decoded), ("hapBp", s.bp, p.bp), ("detail", s.detail, p.detail)) if a != b]
            if differs:
                wrong.append(f"{where} says {', '.join(f'{w} {a}' for w, a, _ in differs)}; "
                             f"its piece in detail unit {p.detail} has {', '.join(f'{w} {b}' for w, _, b in differs)}")
        stated = listed.pop((s.line, s.piece), [])
        if p is not None and p.blocks is not None:
            unit = (s.tile[0], str(s.tile[1]))
            if len(stated) != 1:
                wrong.append(f"{where} has {len(stated)} blocks rows")
            elif stated[0] != (unit,) + p.blocks:
                (seq, name), lo, hi, *text = stated[0]
                wrong.append(f"{where}: its blocks row, in blocks unit {seq}:{name}, says {lo} {hi} {clipped(' '.join(text))}; "
                             f"its piece in detail unit {p.detail} decodes to {p.blocks[0]} {p.blocks[1]} "
                             f"{clipped(' '.join(p.blocks[2:]))}, for blocks unit {unit[0]}:{unit[1]}")
    for (line, piece), stated in sorted(listed.items()):
        wrong.append(f"{line[0]} line at {line[1]}: {len(stated)} blocks rows of piece {piece}, which has no abridged row")
    for w in wrong:
        print("  " + w)
    print(f"{walks}: shard {shard}/{shards}: {len(held)} lines with rows, {expected} on the reference in the GFA, "
          f"{len(summaries)} abridged rows, {blocks_rows} blocks rows, {len(wrong)} wrong")
    print(f"{LEFT_OUT}{left_out}")
    return bool(wrong)


def fork_shard(args, shard, lengths, on_reference, parent_ends):
    """A child process checking one shard, fed its lines through a pipe;
    returns its pid, the pipe's end to write lines to and its report's end
    to read."""
    lines_r, lines_w = os.pipe()
    report_r, report_w = os.pipe()
    sys.stdout.flush()
    sys.stderr.flush()
    pid = os.fork()
    if pid == 0:
        for fd in parent_ends + [lines_w, report_r]:
            os.close(fd)
        os.dup2(report_w, 1)
        os.dup2(report_w, 2)
        code = 1
        try:
            with os.fdopen(lines_r, "rb", buffering=1 << 24) as lines:
                code = int(check_shard(args.walks, shard, args.shards, lines, lengths, on_reference))
        except BaseException:
            traceback.print_exc()
        finally:
            sys.stdout.flush()
            sys.stderr.flush()
            os._exit(code)
    os.close(lines_r)
    os.close(report_w)
    return pid, lines_w, report_r


def stated_once(tags, name):
    values = [t[len(name):] for t in tags if t.startswith(name)]
    return values[0] if len(values) == 1 else f"{len(values)} times"


def rebuild(args):
    tags, _ = walk_header(args.walks)
    sample, reference = reference_of(args.walks), reference_paths(args.walks)
    lengths, on_reference, graph = gfa_nodes(args.gfa, reference)
    failed = 0
    other = sorted(p for p in reference if p.split("#")[0] != sample)
    if other:
        print(f"{args.walks}: #reference names {sample}, and ref rows are cut from {' '.join(other[:3])}")
        failed += 1
    if stated_once(tags, "graph:Z:") != graph:
        print(f"{args.walks}: the #walks line states graph:Z: {stated_once(tags, 'graph:Z:')}, the GFA's S lines hash to {graph}")
        failed += 1
    else:
        print(f"{args.walks}: graph:Z: {graph}, as the GFA's S lines hash")
    left_out = []
    for first in range(0, args.shards, args.jobs):
        group = range(first, min(first + args.jobs, args.shards))
        ends = {}
        for shard in group:
            ends[shard] = fork_shard(args, shard, lengths, on_reference, [fd for _, *fds in ends.values() for fd in fds])
        feeds = {shard: os.fdopen(w, "wb", buffering=1 << 24) for shard, (_, w, _) in ends.items()}
        closed = set()
        for line in gfa_bytes(args.gfa):
            if is_path(line):
                shard = zlib.crc32(name_of(line, lengths)[0].encode("utf-8", "surrogateescape")) % args.shards
                if shard in feeds and shard not in closed:
                    try:
                        feeds[shard].write(line)
                    except BrokenPipeError:
                        closed.add(shard)
        for feed in feeds.values():
            try:
                feed.close()
            except BrokenPipeError:
                pass
        for shard, (pid, _, report) in ends.items():
            with os.fdopen(report, "rb") as f:
                for line in f:
                    if line.startswith(LEFT_OUT.encode()):
                        left_out.append(int(line[len(LEFT_OUT):]))
                    else:
                        sys.stdout.buffer.write(line)
            code = os.waitstatus_to_exitcode(os.waitpid(pid, 0)[1])
            if code < 0:
                print(f"{args.walks}: shard {shard}/{args.shards}: killed by signal {-code}")
            sys.stdout.flush()
            failed += code != 0
    if len(left_out) != args.shards:
        print(f"{args.walks}: {args.shards - len(left_out)} shards counted no lines left out")
        failed += 1
    elif stated_once(tags, "leftout:i:") != str(sum(left_out)):
        print(f"{args.walks}: the #walks line states leftout:i: {stated_once(tags, 'leftout:i:')}, "
              f"{sum(left_out)} lines of the GFA with a step visit no node of the reference")
        failed += 1
    else:
        print(f"{args.walks}: leftout:i: {sum(left_out)}, as the GFA's lines give it")
    sys.exit(1 if failed else 0)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("lift")
    a.add_argument("paf")
    a.add_argument("seqs", nargs="+")
    a.add_argument("--gap", type=int, default=20)
    b = sub.add_parser("score")
    b.add_argument("lift")
    b.add_argument("walks")
    b.add_argument("--haps", required=True, help="PanSN sample#haplotype list")
    b.add_argument("--regions")
    b.add_argument("--present", type=int, default=300)
    d = sub.add_parser("rebuild")
    d.add_argument("walks")
    d.add_argument("gfa")
    d.add_argument("--shards", type=int, default=1, help="N: split the lines by their path name's hash into N shards")
    d.add_argument("--jobs", type=int, default=1, help="K: check K shards at once, each GFA read feeding K")
    c = sub.add_parser("cost")
    c.add_argument("walks")
    c.add_argument("--top", type=int, default=5)
    args = p.parse_args()
    sys.stdout.reconfigure(errors="surrogateescape")
    check_p_names()
    {"lift": lift, "score": score, "rebuild": rebuild, "cost": cost}[args.cmd](args)


if __name__ == "__main__":
    main()
