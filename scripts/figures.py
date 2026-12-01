#!/usr/bin/env python3
"""figures.py <gfa-to-tabix binary> [--check]

Runs the tool on docs/figures/*.gfa and redraws docs/figures/*.svg from the
lines it writes.
With --check, exits 1 if a figure differs from what the tool writes now.
Either way, exits 1 if docs/walks-format-in-brief.md or
docs/walks-format-by-example.md quotes a W line, a walk file line or a
directory line that the example's files lack.
"""

import gzip
import html
import subprocess
import sys
import tempfile
from pathlib import Path

FIGURES = Path(__file__).resolve().parent.parent / "docs" / "figures"
REF = "GRCh38"
QUERY = ("chr1", 12, 18)

BLUE = ("#e8eef7", "#a9bfe2", "#4a6fa5")
ORANGE = ("#fde6cf", "#f3c08f", "#c77a2b")
VIOLET = ("#ede4f5", "#c9b3e0", "#8a5fb0")
GREEN = ("#e3f1e6", "#a8d1b0", "#3f8a55")
HIGHLIGHT = "#fff3b0"


def read_rows(path):
    with gzip.open(path, "rt") as f:
        return [line.rstrip("\n").split("\t") for line in f if not line.startswith("#")]


def overlaps(row):
    seq, qstart, qend = QUERY
    return row[0] == seq and int(row[1]) < qend and int(row[2]) > qstart


def run_query(segs, links):
    returned = {r[3] for r in segs if overlaps(r)}
    hits = [r for r in links if overlaps(r)]
    ends = [(r[3][:-1], r[4][:-1]) for r in hits]
    kept = {i for i, (a, b) in enumerate(ends) if a in returned or b in returned}
    far = {n for i in kept for n in ends[i]} - returned
    kept |= {i for i, (a, b) in enumerate(ends) if a in far and b in far}
    return {"returned": returned, "hits": hits, "ends": ends, "kept": kept, "far": far}


def overview_svg(node_lines, link_lines, prefix):
    """The graph on the reference's coordinates and, under it, each node
    line of the file as a bar at the interval it is filed under beside the
    start of its text, in its node's colour. The window crosses the bars of
    the lines its query returns, which are bold, and the rest are faded."""
    seq, qstart, qend = QUERY
    q = run_query([r[:3] + r[4:] for r in node_lines], [r[:3] + r[4:] for r in link_lines])
    kept = [q["hits"][i] for i in sorted(q["kept"])]
    nodes = {r[4]: r for r in node_lines}
    ref = sorted((n for n in nodes if nodes[n][5] == "0"), key=lambda n: int(nodes[n][1]))
    alt = next(n for n in nodes if nodes[n][5] != "0")
    edges = [(r[4][:-1], r[5][:-1]) for r in link_lines]
    lo, hi = int(nodes[ref[0]][1]), int(nodes[ref[-1]][2])
    node_pale, node_ink = REF_FILL, REF_STROKE
    region = f"{seq}:{qstart + 1}-{qend}"
    c, shade = Canvas(), Canvas()
    width, left, ax0, ax1, text_x, size = 640, 24, 64, 304, 336, 13
    x_of = lambda bp: ax0 + (ax1 - ax0) * (bp - lo) / (hi - lo)
    box_h, alt_y, ref_y, axis = 30, 40, 92, 136

    c.out.append(f'<defs><marker id="head" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">'
                 f'<path d="M0,0 L7,3.5 L0,7 z" fill="{MUTED}"/></marker></defs>')
    c.say(text_x, ref_y + box_h / 2 + 5, f"tabix {prefix}.graph.bed.gz {region}", 13, weight="bold")

    box = {n: (x_of(int(nodes[n][1])) + 8, x_of(int(nodes[n][2])) - 8, ref_y) for n in ref}
    into, out_ = next(a for a, b in edges if b == alt), next(b for a, b in edges if a == alt)
    middle = (box[into][1] + box[out_][0]) / 2
    box[alt] = (middle - 24, middle + 24, alt_y)
    for a, b in edges:
        (a0, a1, ay), (b0, b1, by) = box[a], box[b]
        start, end = ((a1, ay + box_h / 2), (b0, by + box_h / 2)) if ay == by else (
            ((a0 + a1) / 2, ay), (b0, by + box_h / 2)) if ay > by else ((a1, ay + box_h / 2), ((b0 + b1) / 2, by))
        c.out.append(f'<line x1="{start[0]:.1f}" y1="{start[1]:.1f}" x2="{end[0]:.1f}" y2="{end[1]:.1f}" '
                     f'stroke="{MUTED}" stroke-width="2" marker-end="url(#head)"/>')
    alt_pale, _, alt_ink = BLUE
    node_colours = lambda n: (alt_pale, alt_ink) if n == alt else (node_pale, node_ink)
    for n, (x0, x1, y) in box.items():
        pale, ink = node_colours(n)
        c.rect(x0, y, x1 - x0, box_h, pale, 6, ink, 1.2)
        c.say((x0 + x1) / 2, y + box_h / 2 + 5, n, 13, INK, "bold", SANS, "middle")
    c.say(middle, alt_y - 7, nodes[alt][6], 11, alt_ink, "bold", SANS, "middle")
    c.line(x_of(lo), axis, x_of(hi), axis, width=1.2)
    c.say(x_of(lo) - 10, axis + 18, seq, 11, MUTED, "bold", SANS, "end")
    for bp in range(lo, hi + 1, 10):
        c.line(x_of(bp), axis, x_of(bp), axis + 5)
        c.say(x_of(bp), axis + 18, str(bp), 11, MUTED, anchor="middle")

    cw = 0.602 * size
    widths = [max(len(r[i]) for r in node_lines) for i in range(5)]
    xs = [text_x + (sum(widths[:i]) + 1.6 * i) * cw for i in range(5)]
    y = 180
    c.say(xs[0], y, "filed under", 11, MUTED, font=SANS)
    c.say(xs[3], y, "node", 11, MUTED, font=SANS)
    for r in node_lines:
        y += 22
        hit = r[4] in q["returned"]
        pale, dark = node_colours(r[4])
        a, b = x_of(int(r[1])), x_of(int(r[2]))
        c.rect(a + 1, y - 10, b - a - 2, 10, pale, 2, dark, opacity=None if hit else 0.35)
        if hit:
            c.rect(text_x - 6, y - 15, xs[-1] + widths[-1] * cw - text_x + 12, 21, pale, 3)
        for x, cell in zip(xs, r):
            c.say(x, y, cell, size, INK if hit else GREY, "bold" if hit else "normal")
    y += 30
    hits = len(q["hits"])
    c.say(xs[0], y, f"and the link lines filed across it, {hits} of {len(link_lines)} here", 11, MUTED, font=SANS)
    shade.rect(x_of(qstart), 10, x_of(qend) - x_of(qstart), y - 34, HIGHLIGHT)
    c.out.insert(0, "\n".join(shade.out))
    return c.svg(width, y + 18)


def tokens(column):
    return [] if column == "." else [int(t) for t in column.split(",")]


def deltas(column, prev=0):
    """Decodes 2 × (value − previous) + bit tokens into (value, bit) pairs."""
    out = []
    for t in tokens(column):
        bit = t & 1
        prev += (t - bit) // 2
        out.append((prev, bit))
    return out, prev


def flipped(route):
    entry, interior, exit_ = route
    rev = lambda h: h and (h[0], 1 - h[1])
    return rev(exit_), [rev(h) for h in reversed(interior)], rev(entry)


def tile_routes(rows):
    """A tile's route rows as entry, interior and exit handles."""
    routes, prev = [], 0
    for row in rows:
        if row[3] == "route":
            entry, prev = deltas(row[4], prev)
            interior, prev = deltas(row[5], prev)
            exit_, prev = deltas(row[6], prev)
            routes.append((entry[0] if entry else None, interior, exit_[0] if exit_ else None))
    return routes


def tile_reference(rows):
    return [h for r in sorted((r for r in rows if r[3] == "ref"), key=lambda r: int(r[6])) for h in deltas(r[9])[0]]


def piece_steps(rows, row):
    """A walk row's steps, for a tile whose reference passes each node once
    and a piece that starts and ends on it."""
    R, routes = tile_reference(rows), tile_routes(rows)
    taken = [flipped(routes[i]) if flip else routes[i] for i, flip in deltas(row[10])[0]]
    if ":" in row[10] or "@" in row[9] + row[10] or any(None in (entry, exit_) for entry, _, exit_ in taken):
        sys.exit("figures.py: the rows figure expects pieces that start and end on a reference passed once")
    pos = R.index((int(row[9]) >> 1, int(row[9]) & 1))
    steps = [R[pos]]
    for entry, interior, exit_ in taken:
        while R[pos] != entry:
            pos += 1
            steps.append(R[pos])
        pos = R.index(exit_)
        steps += [*interior, R[pos]]
    while len(steps) < int(row[8]):
        pos += 1
        steps.append(R[pos])
    return steps


def read_gfa(path):
    lengths, links, paths, contigs = {}, [], {}, {}
    with open(path) as f:
        for line in f:
            fields = line.rstrip("\n").split("\t")
            if fields[0] == "S":
                lengths[fields[1]] = len(fields[2])
            elif fields[0] == "L":
                links.append((fields[1], fields[3]))
            elif fields[0] == "W":
                name = f"{fields[1]}#{fields[2]}"
                paths[name] = [int(x) for x in fields[6].replace("<", ">").split(">") if x]
                contigs[name] = (fields[3], int(fields[4]))
    return lengths, links, paths, contigs


MONO = "Menlo, Consolas, DejaVu Sans Mono, monospace"
SANS = "Helvetica, Arial, sans-serif"
INK, MUTED = "#1f2328", "#57606a"


class Canvas:
    def __init__(self):
        self.out = []

    def say(self, x, y, s, size=12, fill=INK, weight="normal", font=MONO, anchor="start"):
        anchored = "" if anchor == "start" else f' text-anchor="{anchor}"'
        self.out.append(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{fill}" font-weight="{weight}" '
                        f'font-family="{font}"{anchored} xml:space="preserve">{s}</text>')

    def rect(self, x, y, w, h, fill, rx=0, stroke=None, width=1, opacity=None):
        stroked = f' stroke="{stroke}" stroke-width="{width}"' if stroke else ""
        faded = f' opacity="{opacity}"' if opacity else ""
        self.out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}"{stroked}{faded}/>')

    def line(self, x1, y1, x2, y2, stroke=MUTED, width=1):
        self.out.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{stroke}" '
                        f'stroke-width="{width}" stroke-linecap="round"/>')

    def path(self, d, stroke, width=3):
        self.out.append(f'<path d="{d}" fill="none" stroke="{stroke}" stroke-width="{width}" '
                        f'stroke-linecap="round" stroke-linejoin="round"/>')


    def svg(self, width, height):
        size = f'width="{width:.0f}" height="{height:.0f}"'
        return (f'<svg xmlns="http://www.w3.org/2000/svg" {size} viewBox="0 0 {width:.0f} {height:.0f}" '
                f'font-family="{SANS}"><rect {size} fill="white"/>\n' + "\n".join(self.out) + "\n</svg>\n")


def units_of(lines):
    units = []
    for f in lines:
        if f[0] == "#unit":
            units.append((f, []))
        elif units:
            units[-1][1].append(f)
    return units


def byte_range(offset, length):
    return f"bytes {offset}-{offset + length - 1}"


WALK_OPTIONS = ["--walks", "--refs", REF, "--tile", "30"]
WINDOW = (30, 60)
GREY, LINE = "#9aa3ad", "#d0d7de"
HAPLOTYPE_COLOURS = {"CHM13#0": BLUE, "HG002#1": ORANGE, "HG002#2": VIOLET, "HG003#1": GREEN,
                     "HG00733#1": VIOLET, "HG01106#1": GREEN}
ACCENT, GOLD, BREAKPOINT = "#0b7285", "#d4a72c", "#c0392b"
REF_STROKE, REF_FILL = "#575757", "#eceff2"


def node_spans(reference, lengths):
    spans, bp = {}, 0
    for n in reference:
        spans[n] = (bp, bp + lengths[n])
        bp += lengths[n]
    return spans


def detours(spans, path):
    """Where a path leaves the reference's nodes, for nodes of its own or
    for a reference node further on: (leave bp, rejoin bp, own nodes)."""
    out, own, leave = [], [], 0
    for n in path:
        if n in spans:
            if own or spans[n][0] != leave:
                out.append((leave, spans[n][0], own))
                own = []
            leave = spans[n][1]
        else:
            own.append(n)
    return out


def walk_parts(lines, directory, gfa, prefix):
    """What the walk figures draw: the GFA's W lines, the reference's nodes,
    each haplotype's detours, the walk file's units and the two units a
    read of the window fetches, adjacent in the file."""
    lengths, _, paths, contigs = read_gfa(gfa)
    ref = next(name for name in paths if name.startswith(f"{REF}#"))
    reference = [str(n) for n in paths[ref]]
    spans = node_spans(reference, lengths)
    units = units_of(lines)
    table = next(rows for unit, rows in units if unit[4] == "table")
    tile, departures = (next((unit, rows) for unit, rows in units if unit[4] == kind and int(unit[2]) == WINDOW[0])
                        for kind in ("tile", "departures"))
    entries = sorted((e for e in table if e[4] in ("tile", "departures") and e[2:4] == tile[0][2:4]),
                     key=lambda e: int(e[6]))
    first, last = int(entries[0][6]), int(entries[-1][6]) + int(entries[-1][7])
    if sum(int(e[7]) for e in entries) != last - first:
        sys.exit("figures.py: the walk figures expect the window's tile and departure block adjacent in the file")
    return {
        "data": f"{prefix}.{REF}.walks.gz",
        "contig": contigs[ref][0],
        "tile": next(int(f.split(":")[-1]) for f in lines[0] if f.startswith("tile:")),
        "length": sum(lengths[n] for n in reference),
        "spans": spans,
        "lengths": lengths,
        "haplotypes": [(name, detours(spans, [str(n) for n in paths[name]])) for name in paths if name != ref],
        "holders": {(int(unit[2]), int(unit[3])): sorted({r[4].rsplit("#", 1)[0] for r in rows})
                    for unit, rows in units if unit[4] == "departures"},
        "directory": directory,
        "table": table,
        "tile_unit": tile,
        "departures_unit": departures,
        "entries": entries,
        "request": (first, last - first),
    }


def mono_row(c, x, y, fields, size=11.5, bold=(), grey=(), glosses=(), gloss_size=10, colours={}):
    """Draws a row's fields two spaces apart, each at its own x, a field
    in `colours` in the colour of the mark that draws it, and the
    glosses (field, text, line) in small sans under their fields; returns
    the row's right edge and the y below its lowest gloss."""
    cw = 0.602 * size
    xs = [x + sum(len(f) + 2 for f in fields[:i]) * cw for i in range(len(fields))]
    for i, (fx, f) in enumerate(zip(xs, fields)):
        c.say(fx, y, html.escape(f), size, colours.get(i, GREY if i in grey else INK), "bold" if i in bold else "normal")
    bottom = y
    for i, text, line in glosses:
        c.say(xs[i], y + 13 + (gloss_size + 1) * line, html.escape(text), gloss_size, MUTED, font=SANS)
        bottom = max(bottom, y + 13 + (gloss_size + 1) * line)
    return xs[-1] + len(fields[-1]) * cw, bottom


def step(h):
    return f"{'<' if h[1] else '>'}{h[0]}"


def glossed(row, routes, spans):
    """A row's first-look columns, its bold and grey ones and what the
    bold ones encode, for mono_row."""
    kind = row[3]
    if kind == "nodes":
        ids = ", ".join(str(n) for n, _ in deltas(",".join(str(2 * int(t)) for t in row[4].split(",")))[0])
        spec = dict(bold=(3, 4, 5), grey=(0,), glosses=[(4, f"node {ids}, {row[5]} bp", 0)])
    elif kind == "ref":
        steps = " ".join(step(h) for h in deltas(row[9])[0])
        lengths = sorted(set(row[10].split(",")))
        bp = f"{lengths[0]} bp each" if len(lengths) == 1 else f"{row[10]} bp"
        spec = dict(bold=(3, 9, 10), grey=(0, 4, 5, 7, 11), glosses=[(9, steps, 0), (10, bp, 0)])
    elif kind == "route":
        entry, interior, exit_ = routes[tuple(row)]
        parts = [[entry], interior, [exit_]]
        number = list(routes).index(tuple(row))
        spec = dict(bold=(3, 4, 5, 6), grey=(0,),
                    glosses=[(3, f"route {number}", 0)]
                    + [(4 + i, " ".join(step(h) for h in hs if h), 0) for i, hs in enumerate(parts)])
    elif kind == "walk":
        start = int(row[9])
        taken = ", ".join(f"route {r}" for r, _ in deltas(row[10])[0])
        text = f"{row[8]} steps from {step((start >> 1, start & 1))}, " + (f"taking {taken}" if taken else "no routes")
        spec = dict(bold=(3, 4, 8, 9, 10), grey=(0, 5, 7), glosses=[(8, text, 0)],
                    colours={4: HAPLOTYPE_COLOURS[row[4].rsplit("#", 1)[0]][2]})
    else:
        leave = next(n for n, (_, end) in spans.items() if end == int(row[8]))
        rejoin = next(n for n, (start, _) in spans.items() if start == int(row[11]))
        own = HAPLOTYPE_COLOURS[row[4].rsplit("#", 1)[0]][2]
        has_own = row[6] != "0"
        owned = [(6, f"{row[6]} bp of its own", 1), (14, "own steps' tile", 1)] if has_own else []
        spec = dict(bold=(1, 2, 3, 4, 8, 11) + ((6, 14) if has_own else ()),
                    grey=(0, 5, 7, 9, 10, 12, 13) + (() if has_own else (6, 14)),
                    glosses=[(1, f">{leave} to >{rejoin}", 0), (8, f"leaves {row[8]}", 0), (11, f"rejoins {row[11]}", 0), *owned],
                    colours={4: own, 8: BREAKPOINT, 11: BREAKPOINT})
    return spec


def decoded_routes(unit, rows):
    """A tile's route rows, by row, as entry, interior and exit handles."""
    return dict(zip((tuple(r) for r in rows if r[3] == "route"), tile_routes(rows))) if unit[4] == "tile" else {}


def ruler(c, x_of, y, parts):
    """The contig's coordinates with its tiles bracketed above."""
    tile, length = parts["tile"], parts["length"]
    for start in range(0, length, tile):
        x0, x1 = x_of(start), x_of(start + tile)
        c.rect(x0 + 1, y - 26, x1 - x0 - 2, 18, "none", 3, LINE)
        c.say((x0 + x1) / 2, y - 13, f"tile {start}", 11, MUTED, "bold", anchor="middle")
    c.line(x_of(0), y, x_of(length), y, width=1.2)
    c.say(x_of(0) - 8, y + 18, parts["contig"], 10, MUTED, "bold", SANS, "end")
    for bp in range(0, length + 1, 10):
        tall = bp % tile == 0
        c.line(x_of(bp), y, x_of(bp), y + (6 if tall else 3))
        if tall:
            c.say(x_of(bp), y + 18, str(bp), 10, MUTED, anchor="middle")


def window_label(parts):
    return f"{parts['contig']}:{WINDOW[0] + 1}-{WINDOW[1]}"


def window_shade(c, x_of, top, bottom, label=None):
    s, e = WINDOW
    c.rect(x_of(s), top, x_of(e) - x_of(s), bottom - top, HIGHLIGHT)
    if label:
        c.say((x_of(s) + x_of(e)) / 2, top + 13, label, 11.5, INK, "bold", SANS, "middle")


def node_box(c, x0, x1, y, h, label, fill, stroke):
    c.rect(x0 + 1.5, y, x1 - x0 - 3, h, fill, 4, stroke, 1.2)
    c.say((x0 + x1) / 2, y + h / 2 + 4, label, 11, INK, "bold", SANS, "middle")


def reference_boxes(c, x_of, y, parts):
    for n, (start, end) in parts["spans"].items():
        node_box(c, x_of(start), x_of(end), y, 22, n, REF_FILL, REF_STROKE)


def hug(c, x_of, y, colours, dips, depth, parts, own_colours=None):
    """A haplotype's line along the reference. It dips to a box of its own
    nodes where it walks them, and thins to a dashed link over reference
    nodes it skips."""
    fill, _, stroke = colours
    d, boxes = f"M{x_of(0):.1f},{y:.1f}", []
    for leave, rejoin, own in dips:
        xl, xr = x_of(leave), x_of(rejoin)
        if own:
            ramp = min(18, (xr - xl) / 4)
            w = max(min(x_of(sum(parts["lengths"][n] for n in own)) - x_of(0), xr - xl - 2 * ramp - 8),
                    6.5 * len(" ".join(own)) + 9)
            d += (f" L{xl:.1f},{y:.1f} C{xl + ramp / 2:.1f},{y:.1f} {xl + ramp / 2:.1f},{y + depth:.1f} {xl + ramp:.1f},{y + depth:.1f}"
                  f" L{xr - ramp:.1f},{y + depth:.1f} C{xr - ramp / 2:.1f},{y + depth:.1f} {xr - ramp / 2:.1f},{y:.1f} {xr:.1f},{y:.1f}")
            boxes.append(((xl + xr - w) / 2, (xl + xr + w) / 2, " ".join(own)))
        else:
            d += f" L{xl:.1f},{y:.1f} M{xr:.1f},{y:.1f}"
            c.out.append(f'<line x1="{xl:.1f}" y1="{y:.1f}" x2="{xr:.1f}" y2="{y:.1f}" stroke="{stroke}" '
                         f'stroke-width="1.5" stroke-dasharray="5 4"/>')
    c.path(f"{d} L{x_of(parts['length']):.1f},{y:.1f}", stroke)
    own_fill, _, own_stroke = own_colours or colours
    for b0, b1, label in boxes:
        node_box(c, b0, b1, y + depth - 9, 18, label, own_fill, own_stroke)


def lane_y(top, lane):
    return top + 116 + 14 * lane


def graph_over_tiles(c, x_of, left, top, parts, only=None):
    """The tiles, the contig's ruler and the reference's nodes, then each
    haplotype as a lane, or the ones named in `only`: those that stay on
    the reference first, and those that dip to nodes of their own last, so
    no dip crosses another lane. Returns the y below the lowest mark."""
    ruler(c, x_of, top + 52, parts)
    y_ref = top + 82
    reference_boxes(c, x_of, y_ref, parts)
    c.say(left, y_ref + 15, f"{REF}#0", 11.5, REF_STROKE, "bold")
    widest = lambda dips: max((rejoin - leave for leave, rejoin, _ in dips), default=0)
    dips_down = lambda dips: any(own for _, _, own in dips)
    lanes = sorted((h for h in parts["haplotypes"] if not only or h[0] in only),
                   key=lambda h: (dips_down(h[1]), widest(h[1])))
    bottom, dipping = y_ref + 34, 0
    for lane, (name, dips) in enumerate(lanes):
        y, depth = lane_y(top, lane), 30 + 24 * dipping
        hug(c, x_of, y, HAPLOTYPE_COLOURS[name], dips, depth, parts)
        c.say(left, y + 4, name, 11.5, HAPLOTYPE_COLOURS[name][2], "bold")
        dipping += dips_down(dips)
        bottom = max(bottom, y + (depth + 9 if dips_down(dips) else 4))
    return bottom + 3


EXAMPLE = "walks-example"
QUOTING = [FIGURES.parent / "walks-format-in-brief.md", FIGURES.parent / "walks-format-by-example.md"]


QUOTED = ("W", "#reference", "#haplotype", "#unit", "#entry", "#header")


def misquoted(lines, directory):
    """The fenced W lines, header, #unit, #entry and directory lines and
    rows of the pages about the example that are not a line of its GFA, of
    its walk file or of its directory, each with its page."""
    gfa = (FIGURES / f"{EXAMPLE}.gfa").read_text().splitlines()
    written = {tuple(f) for f in lines + directory} | {tuple(line.split()) for line in gfa}
    quoted = []
    for page in QUOTING:
        fenced = False
        for line in page.read_text().splitlines():
            fenced = fenced != line.startswith("```")
            fields = tuple(line.split())
            if fenced and fields and (fields[0] in QUOTED or fields[0].startswith(f"{REF}#")):
                quoted.append((page, fields))
    return [(page, " ".join(fields)) for page, fields in quoted if fields not in written]


def file_label(c, x, y, parts, size=12):
    """The walk file's name, marked as the tool's own format."""
    c.say(x, y, parts["data"], size, weight="bold")
    c.say(x + 0.602 * size * (len(parts["data"]) + 2), y, "a walk file, not Tabix", 11.5, MUTED, font=SANS)


def unit_bar(c, x_of, left, right, y, parts, lit):
    """The data file as a bar of its units, each tile and its departures
    under their stretch of the reference and the lit ones bold. A
    departures unit that holds one haplotype's rows is outlined in that
    haplotype's colour and names it. Returns the y below the bar."""
    h = 34
    blocks = [(left, x_of(0), "header", False, None, "")]
    for start, end in sorted({(int(e[2]), int(e[3])) for e in parts["table"]}):
        units = [e for e in parts["table"] if (int(e[2]), int(e[3])) == (start, end)]
        share = (x_of(end) - x_of(start)) / len(units)
        for k, e in enumerate(units):
            holders = parts["holders"].get((start, end), []) if e[4] == "departures" else []
            held = len(holders) == 1
            label = f"tile {e[5]}" if e[4] == "tile" else e[4]
            blocks.append((x_of(start) + share * k, x_of(start) + share * (k + 1), label, lit(e),
                           HAPLOTYPE_COLOURS[holders[0]][2] if held else None, holders[0] if held else ""))
    blocks.append((x_of(parts["length"]), right, "table", False, None, ""))
    for a, b, label, bold, colour, holder in sorted(blocks, key=lambda block: block[4] is not None):
        c.rect(a + 1, y, b - a - 2, h, "none", 3, colour or LINE, 1.5 if colour else 1)
        c.say((a + b) / 2, y + (15 if holder else 21), label, 10, INK, "bold" if bold else "normal", anchor="middle")
        c.say((a + b) / 2, y + 27, holder, 10, colour or INK, "bold", anchor="middle")
    return y + h


def example_svg(parts):
    """The graph over the walk file as a bar of its units, each tile and
    its departures under their stretch of the reference; the window's two
    units are shaded with the graph above them."""
    c, shade = Canvas(), Canvas()
    width, left, x0 = 900, 24, 160
    x_of = lambda bp: x0 + (width - 110 - x0) * bp / parts["length"]
    bottom = graph_over_tiles(c, x_of, left, 10, parts)
    name_y = bottom + 34
    file_label(c, left, name_y, parts)
    label_y = unit_bar(c, x_of, left, width - left, name_y + 12, parts, lambda e: e in parts["entries"]) + 20
    c.say((x_of(WINDOW[0]) + x_of(WINDOW[1])) / 2, label_y, "one range request", 11.5, INK, "bold", SANS, "middle")
    window_shade(shade, x_of, 10, label_y + 10, window_label(parts))
    c.out.insert(0, "\n".join(shade.out))
    return c.svg(width, label_y + 22)


def hop(c, d, tip, heading, colour, number, at):
    """A numbered arrow along the path `d`, its head at `tip` pointing
    `heading`, up or left."""
    x, y = tip
    head = f"M{x:.1f},{y:.1f} l-6,10 l12,0 z" if heading == "up" else f"M{x:.1f},{y:.1f} l10,-6 l0,12 z"
    c.out.append(f'<path d="{d}" fill="none" stroke="{colour}" stroke-width="2"/><path d="{head}" fill="{colour}"/>'
                 f'<circle cx="{at[0]:.1f}" cy="{at[1]:.1f}" r="9" fill="{colour}"/>')
    c.say(at[0], at[1] + 4, str(number), 11.5, "white", "bold", SANS, "middle")


def bytes_svg(parts):
    """Where a window's bytes are, as two lookups. The reference over its
    tiles; the table as a row of its lines, a unit's byte range over the
    unit; the data file as a bar of its units; and the .idx line. Lookup 1
    is the .idx line that gives the table, lookup 2 the table's lines for
    the window, which is shaded down onto them and no further."""
    c, shade = Canvas(), Canvas()
    width, left, x0 = 900, 24, 160
    x_of = lambda bp: x0 + (width - 110 - x0) * bp / parts["length"]
    ruler(c, x_of, 62, parts)
    reference_boxes(c, x_of, 92, parts)
    c.say(left, 107, f"{REF}#0", 11.5, REF_STROKE, "bold")
    row, row_h = 134, 28
    c.say(left, row + 18, "table", 12, ACCENT, "bold")
    for start, end in sorted({(int(e[2]), int(e[3])) for e in parts["table"]}):
        units = [e for e in parts["table"] if (int(e[2]), int(e[3])) == (start, end)]
        share = (x_of(end) - x_of(start)) / len(units)
        for k, e in enumerate(units):
            hit = e in parts["entries"]
            c.rect(x_of(start) + share * k + 1, row, share - 2, row_h, "#ffe066" if hit else "white", 3, ACCENT, 1.5)
            c.say(x_of(start) + share * (k + 0.5), row + 18, byte_range(int(e[6]), int(e[7])), 10, INK if hit else MUTED,
                  "bold" if hit else "normal", anchor="middle")
    window_shade(shade, x_of, 10, row + row_h + 6, window_label(parts))
    data = parts["data"]
    name_y = row + row_h + 46
    file_label(c, left, name_y, parts)
    bar, h = name_y + 12, 34
    lit0, lit1 = x_of(WINDOW[0]), x_of(WINDOW[1])
    table0, table1 = x_of(parts["length"]), width - left
    c.rect(lit0 + 1, bar, lit1 - lit0 - 2, h, "#ffe066", 3)
    unit_bar(c, x_of, left, table1, bar, parts, lambda e: e in parts["entries"])
    c.rect(lit0 + 1, bar, lit1 - lit0 - 2, h, "none", 3, GOLD, 1.5)
    c.rect(table0 + 1, bar, table1 - table0 - 2, h, "none", 3, ACCENT, 1.5)
    mid, table_mid = (lit0 + lit1) / 2, (table0 + table1) / 2
    c.path(f"M{table_mid:.1f},{bar - 1} V{row + row_h / 2 + 8:.1f} Q{table_mid:.1f},{row + row_h / 2:.1f} "
           f"{table_mid - 8:.1f},{row + row_h / 2:.1f} H{table0:.1f}", ACCENT, 1.5)
    gap = (row + row_h + bar) / 2
    c.out.append(f'<path d="M{mid:.1f},{row + row_h + 1} V{bar - 12}" fill="none" stroke="{ACCENT}" stroke-width="2"/>'
                 f'<path d="M{mid:.1f},{bar - 2} l-6,-10 l12,0 z" fill="{ACCENT}"/>'
                 f'<circle cx="{mid:.1f}" cy="{gap - 4:.1f}" r="9" fill="{ACCENT}"/>')
    c.say(mid, gap, "2", 11.5, "white", "bold", SANS, "middle")
    c.say(mid + 18, gap, f"one request, {byte_range(*parts['request'])}", 11.5, INK, "bold", SANS)
    idx_y = bar + h + 40
    c.say(left, idx_y, f"{data}.idx", 12, weight="bold")
    sequence = parts["directory"][2]
    line_x = left + 0.602 * 12 * (len(data) + 6)
    end, below = mono_row(c, line_x, idx_y, sequence, 11.5, bold=(1, 2), colours={1: ACCENT, 2: ACCENT},
                          glosses=[(1, "offset", 0), (2, "length", 0)])
    run = idx_y - 4
    hop(c, f"M{end + 12:.1f},{run:.1f} H{table_mid - 8:.1f} Q{table_mid:.1f},{run:.1f} {table_mid:.1f},{run - 8:.1f} V{bar + h + 12}",
        (table_mid, bar + h + 2), "up", ACCENT, 1, ((end + table_mid) / 2, run))
    c.out.insert(0, "\n".join(shade.out))
    return c.svg(width, below + 14)


def step_boxes(c, x_of, y, steps, parts, lane=None, own_colours=None):
    """A row's steps as boxes on one line: a reference node, in grey, at
    its place, and nodes off the reference between the reference nodes
    either side. A haplotype's steps have its lane under them, as in the
    graph figures; a route's are joined by links. Lane or link, it is
    dashed where a step skips reference nodes."""
    spans, lengths, h = parts["spans"], parts["lengths"], 20
    boxes, own = [], []
    for node, _ in steps:
        if str(node) in spans:
            start, end = spans[str(node)]
            if own:
                gap0, gap1 = boxes[-1][1], x_of(start)
                widths = [x_of(lengths[n]) - x_of(0) for n in own]
                x = (gap0 + gap1 - sum(widths)) / 2
                for n, w in zip(own, widths):
                    boxes.append((x, x + w, n))
                    x += w
                own = []
            boxes.append((x_of(start), x_of(end), str(node)))
        else:
            own.append(str(node))
    fill, _, stroke = lane or ("white", None, REF_STROKE)
    line_y = y + h + 5 if lane else y + h / 2
    dashed = lambda x0, x1: c.out.append(
        f'<line x1="{x0:.1f}" y1="{line_y:.1f}" x2="{x1:.1f}" y2="{line_y:.1f}" stroke="{stroke}" stroke-width="1.5" stroke-dasharray="5 4"/>')
    for (a0, a1, a), (b0, b1, b) in zip(boxes, boxes[1:]):
        skips = a in spans and b in spans and spans[a][1] != spans[b][0]
        if skips:
            dashed(a1, b0)
        elif lane or a1 < b0 - 4:
            c.line(a1 - (2 if lane else 0), line_y, b0 + (2 if lane else 0), line_y, stroke, 3)
    for x0, x1, label in boxes:
        if lane:
            c.line(x0 + 2, line_y, x1 - 2, line_y, stroke, 3)
        on_reference = label in spans
        own_fill, own_stroke = (own_colours[0], own_colours[2]) if own_colours else (fill, stroke if lane else REF_STROKE)
        node_box(c, x0, x1, y, h, label, REF_FILL if on_reference else own_fill, REF_STROKE if on_reference else own_stroke)


def says(row, rows, routes):
    """What a row of a tile says, in plain words."""
    kind = row[3]
    if kind == "ref":
        lengths = sorted(set(row[10].split(",")))
        bp = f"{lengths[0]} bp each" if len(lengths) == 1 else f"{row[10]} bp"
        return f"the reference: {' '.join(step(h) for h in deltas(row[9])[0])}, {bp}"
    if kind == "nodes":
        ids = [str(n) for n, _ in deltas(",".join(str(2 * int(t)) for t in row[4].split(",")))[0]]
        return "; ".join(f"node {n} is {bp} bp" for n, bp in zip(ids, row[5].split(",")))
    if kind == "route":
        entry, interior, exit_ = routes[tuple(row)]
        return f"route {list(routes).index(tuple(row))}: {' '.join(step(h) for h in [entry, *interior, exit_])}"
    start = int(row[9])
    taken = ", ".join(f"route {r}" for r, _ in deltas(row[10])[0]) or "no route"
    return f"from {step((start >> 1, start & 1))}, {taken}, {row[8]} steps"


def rows_svg(parts):
    """The rows of the window's tile in three columns: the kind of row,
    with a walk row's path, what the row says in plain words, and the
    steps it gives as nodes along the reference."""
    c = Canvas()
    width, left, says_x, draw_x = 820, 24, 200, 470
    unit, rows = parts["tile_unit"]
    s, e = WINDOW
    x_of = lambda bp: draw_x + (width - left - draw_x) * (bp - s) / (e - s)
    routes = decoded_routes(unit, rows)
    y = 34
    c.say(left, y, f"{unit[4]} {unit[5]}", 12, INK, "bold")
    c.say(says_x, y, f"{parts['contig']} {unit[2]} to {unit[3]}", 11.5, INK, font=SANS)
    c.line(x_of(s), y - 4, x_of(e), y - 4, width=1.2)
    for bp in (s, e):
        c.line(x_of(bp), y - 4, x_of(bp), y + 1)
        c.say(x_of(bp), y - 10, str(bp), 10, MUTED, anchor="middle")
    c.say((x_of(s) + x_of(e)) / 2, y - 10, parts["contig"], 10, MUTED, "bold", SANS, "middle")
    for r in rows:
        y += 34
        kind = r[3]
        c.say(left, y, kind, 12, INK, "bold")
        if kind == "walk":
            name = r[4].rsplit("#", 1)[0]
            c.say(left + 0.602 * 12 * (len(kind) + 2), y, name, 12, HAPLOTYPE_COLOURS[name][2], "bold")
        c.say(says_x, y, html.escape(says(r, rows, routes)), 11.5, INK, font=SANS)
        if kind == "ref":
            step_boxes(c, x_of, y - 14, tile_reference(rows), parts)
        elif kind == "route":
            entry, interior, exit_ = routes[tuple(r)]
            step_boxes(c, x_of, y - 14, [entry, *interior, exit_], parts)
        elif kind == "walk":
            step_boxes(c, x_of, y - 18, piece_steps(rows, r), parts, HAPLOTYPE_COLOURS[r[4].rsplit("#", 1)[0]])
    return c.svg(width, y + 18)


def departure_svg(parts):
    """A haplotype that crosses the window with no step in it: its lane
    over the tiles with the two breakpoints dotted, its departure row as a
    bar at the stretch the row is about, the file's units with the
    departures units outlined in its colour, and the row itself."""
    c, shade = Canvas(), Canvas()
    width, left, x0 = 900, 24, 160
    x_of = lambda bp: x0 + (width - 110 - x0) * bp / parts["length"]
    row = parts["departures_unit"][1][0]
    name = row[4].rsplit("#", 1)[0]
    fill, _, stroke = HAPLOTYPE_COLOURS[name]
    bottom = graph_over_tiles(c, x_of, left, 10, parts, only=[name])
    for bp in (row[8], row[11]):
        x = x_of(int(bp))
        c.out.append(f'<circle cx="{x:.1f}" cy="{lane_y(10, 0)}" r="5" fill="{BREAKPOINT}" stroke="white" stroke-width="1.5"/>')
        c.say(x, lane_y(10, 0) + 19, bp, 10.5, BREAKPOINT, "bold", anchor="middle")
    a, b, bar = x_of(int(row[1])), x_of(int(row[2])), bottom + 30
    c.say(left, bar + 10, "its departure row", 11.5, INK, "bold", SANS)
    c.rect(a + 1, bar, b - a - 2, 12, fill, 2, stroke, 1.2)
    for x, bp, anchor in ((a - 6, row[1], "end"), (b + 6, row[2], "start")):
        c.say(x, bar + 10, bp, 10.5, INK, "bold", anchor=anchor)
    for x in (a, b):
        c.out.append(f'<line x1="{x:.1f}" y1="{10 + 82 + 22:.1f}" x2="{x:.1f}" y2="{bar:.1f}" stroke="{GREY}" '
                     f'stroke-width="1" stroke-dasharray="2 3"/>')
    name_y = bar + 46
    file_label(c, left, name_y, parts)
    under = unit_bar(c, x_of, left, width - left, name_y + 12, parts, lambda e: e in parts["entries"])
    y = under + 40
    row_w = 0.602 * 11.5 * (sum(len(f) + 2 for f in row) - 2) + 12
    c.rect(left - 6, y - 14, row_w, 21, fill, 3, stroke, 1.2)
    held = x_of(WINDOW[0]) + (x_of(WINDOW[1]) - x_of(WINDOW[0])) * 0.75
    c.line(min(held, left - 16 + row_w), under + 1, min(held, left - 16 + row_w), y - 14, stroke, 1.5)
    y = mono_row(c, left, y, row, **glossed(row, {}, parts["spans"]))[1]
    window_shade(shade, x_of, 10, under + 8, window_label(parts))
    c.out.insert(0, "\n".join(shade.out))
    return c.svg(width, y + 16)


TILE = "walks-tile"


def tile_parts(lines, gfa, prefix):
    """What the tile figure draws: the reference's nodes, each haplotype's
    detours, and the file's units in order with the window's byte range."""
    lengths, _, paths, contigs = read_gfa(gfa)
    ref = next(name for name in paths if name.startswith(f"{REF}#"))
    reference = [str(n) for n in paths[ref]]
    spans = node_spans(reference, lengths)
    units = [u[4] for u, _ in units_of(lines)]
    if units != ["tile"] * (len(units) - 1) + ["table"]:
        sys.exit(f"figures.py: the tile figure expects tiles and a table, got {units}")
    entries = [f for f in lines if f[0] == "#entry"]
    window = next(f for f in entries if int(f[2]) == WINDOW[0])
    window_unit, window_rows = next((u, rows) for u, rows in units_of(lines) if u[4] == "tile" and int(u[2]) == WINDOW[0])
    return {
        "data": f"{prefix}.{REF}.walks.gz",
        "contig": contigs[ref][0],
        "tile": next(int(f.split(":")[-1]) for f in lines[0] if f.startswith("tile:")),
        "length": sum(lengths[n] for n in reference),
        "spans": spans,
        "lengths": lengths,
        "haplotypes": [(name, detours(spans, [str(n) for n in paths[name]])) for name in paths if name != ref],
        "tiles": [(int(f[2]), int(f[3])) for f in entries],
        "ranges": [(f"tile {f[5]}", byte_range(int(f[6]), int(f[7])), f is window) for f in entries],
        "window_unit": window_unit,
        "window_rows": window_rows,
    }


def arrow_right(c, x0, x1, y, colour, width=2):
    """A straight arrow along y from x0, its head ending at x1."""
    head = 4 * width + 1
    c.out.append(f'<path d="M{x0:.1f},{y:.1f} H{x1 - head:.1f}" fill="none" stroke="{colour}" stroke-width="{width}"/>'
                 f'<path d="M{x1:.1f},{y:.1f} l-{head},-{head / 2 + 0.5:.1f} v{head + 1} z" fill="{colour}"/>')


def badge(c, x, y, number):
    c.out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="9" fill="{INK}"/>')
    c.say(x, y + 4, str(number), 11, "white", "bold", SANS, "middle")


def tile_svg(parts):
    """A read of one region as three things on one line: the region asked
    for, its line of the table, and the tile that line gives. The walk file
    is a frame around its table and its tiles, a tile holding its stretch of
    the graph, and the .idx points at the table."""
    c = Canvas()
    width, frame_x, table_x, card_x, card_w, gap = 800, 222, 240, 486, 288, 6
    card_h = max(76, 55 + 13 * len(parts["haplotypes"]))
    table_w, row_h = 184, 22
    file_label(c, frame_x, 27, parts, 13)
    hit = next(k for k, (_, _, lit) in enumerate(parts["ranges"]) if lit)
    card_y = lambda k: 50 + (card_h + gap) * k
    centre = lambda k: card_y(k) + card_h / 2
    frame_h = card_y(len(parts["tiles"]) - 1) + card_h + 12 - 38
    c.rect(frame_x, 38, width - 14 - frame_x, frame_h, "#f6f8fa", 8, LINE)

    table_y = centre(hit) - row_h * (hit + 1.5)
    row_y = lambda k: table_y + row_h * (k + 1)
    c.rect(table_x, table_y, table_w, row_h * (len(parts["ranges"]) + 1), "white", 5, ACCENT, 1.2)
    c.say(table_x + 11, table_y + 15.5, "table", 12, ACCENT, "bold", SANS)
    c.line(table_x, table_y + row_h, table_x + table_w, table_y + row_h, ACCENT, 1.2)
    c.rect(table_x, row_y(hit), table_w, row_h, HIGHLIGHT, 0, GOLD, 1.5)
    for k, (name, bytes_, lit) in enumerate(parts["ranges"]):
        ink, weight = (INK, "bold") if lit else (MUTED, "normal")
        c.say(table_x + 11, row_y(k) + 15.5, name, 12, ink, weight)
        c.say(table_x + table_w - 11, row_y(k) + 15.5, bytes_, 12, ink, weight, anchor="end")

    y = centre(hit)
    region = f"{parts['contig']}:{WINDOW[0] + 1}-{WINDOW[1]}"
    badge(c, 52, y, 1)
    c.rect(72, y - 13, 104, 26, HIGHLIGHT, 13, GOLD)
    c.say(124, y + 4.5, region, 12, INK, "bold", anchor="middle")
    arrow_right(c, 176, table_x - 2, y, ACCENT)
    badge(c, (176 + table_x) / 2 - 7, y, 2)
    idx_y = table_y + row_h / 2
    c.say(14, idx_y - 18, "where the table is", 10, MUTED, font=SANS)
    c.rect(14, idx_y - 11, 162, 22, "white", 4, LINE)
    c.say(20, idx_y + 3.5, f"{parts['data']}.idx", 10)
    arrow_right(c, 176, table_x - 2, idx_y, ACCENT, 1.2)

    for k in range(len(parts["tiles"])):
        x0, x1, y0, y1 = table_x + table_w, card_x - 2, row_y(k) + row_h / 2, centre(k)
        if k == hit:
            arrow_right(c, x0, x1, y1, ACCENT)
            badge(c, (x0 + x1) / 2 - 3, y1, 3)
        else:
            c.out.append(f'<path d="M{x0:.1f},{y0:.1f} C{x0 + 32:.1f},{y0:.1f} {x1 - 34:.1f},{y1:.1f} {x1 - 6:.1f},{y1:.1f}" fill="none" stroke="{GREY}"/>'
                         f'<path d="M{x1:.1f},{y1:.1f} l-7,-3.5 v7 z" fill="{GREY}"/>')

    dips_down = lambda dips: any(own for _, _, own in dips)
    lanes = sorted(parts["haplotypes"], key=lambda h: dips_down(h[1]))
    graph_x, graph_w = card_x + 102, 122
    for k, (start, end) in enumerate(parts["tiles"]):
        top, lit = card_y(k), k == hit
        c.rect(card_x, top, card_w, card_h, "#ffe066" if lit else "white", 6, GOLD if lit else LINE, 1.5 if lit else 1)
        c.say(card_x + 12, top + 34, parts["ranges"][k][0], 12, INK, "bold", SANS)
        c.say(card_x + 12, top + 50, f"{parts['contig']}:{start + 1}-{end}", 10, INK if lit else MUTED)
        c.say(card_x + 12, top + 65, parts["ranges"][k][1], 10, INK if lit else MUTED, "bold" if lit else "normal")
        x_of = lambda bp: graph_x + graph_w * bp / (end - start)
        for n, (a, b) in parts["spans"].items():
            if start <= a < end:
                node_box(c, x_of(a - start), x_of(b - start), top + 10, 20, n, REF_FILL, REF_STROKE)
        inside = {"length": end - start, "lengths": parts["lengths"]}
        for lane, (name, dips) in enumerate(lanes):
            here = [(leave - start, rejoin - start, own) for leave, rejoin, own in dips if start <= leave and rejoin <= end]
            if len(here) != len([d for d in dips if d[0] < end and d[1] > start]):
                sys.exit("figures.py: the README figure expects each detour inside one tile")
            hug(c, x_of, top + 41 + 13 * lane, HAPLOTYPE_COLOURS[name], here, 9 + 13 * (len(lanes) - 1 - lane), inside, OWN_NODE)
            if k == 0:
                c.say(graph_x + graph_w + 7, top + 44.5 + 13 * lane, name, 10, HAPLOTYPE_COLOURS[name][2], "bold")
        if k == 0:
            c.say(graph_x + graph_w + 7, top + 23.5, f"{REF}#0", 10, REF_STROKE, "bold")
    return c.svg(width, 38 + frame_h + 12)


OWN_NODE = BLUE
TIMES = {1: "once", 2: "twice"}


def why_svg(parts):
    """Why a walk file is not a Tabix file. On the left, the window's paths
    as one complete row per haplotype, the way a Tabix file would hold
    them. On the right, the same paths as the walk file's tile holds them:
    the reference once and a route once, each over the haplotypes whose
    rows point at it."""
    c = Canvas()
    width, panel_w, gap, top, row_h, pad = 800, 380, 12, 68, 36, 12
    unit, rows = parts["window_unit"], parts["window_rows"]
    routes = decoded_routes(unit, rows)
    walks = [r for r in rows if r[3] == "walk"]
    s, e = WINDOW
    left_x, right_x = 14, 14 + panel_w + gap
    haplotype = lambda r: r[4].rsplit("#", 1)[0]
    taken = {tuple(r): [route for route, _ in deltas(r[10])[0]] for r in walks}
    if any(len(t) > 1 for t in taken.values()):
        sys.exit("figures.py: the why figure expects a haplotype to take at most one route in the window's tile")
    columns = [("ref", INK, tile_reference(rows), [r for r in walks if not taken[tuple(r)]])]
    for number, (entry, interior, exit_) in enumerate(routes.values()):
        columns.append((f"route {number}", ACCENT, [entry, *interior, exit_], [r for r in walks if taken[tuple(r)] == [number]]))
    chip_h = 24
    inner_h = 26 + row_h + 22 + chip_h * max(len(users) for *_, users in columns) + 6
    panel_h = max(2 * pad + row_h * len(walks), 2 * pad + inner_h)

    c.say(left_x + 4, 24, "Why not Tabix: a walk file's rows don't stand alone", 14, INK, "bold", SANS)
    c.say(left_x + 4, top - 11, "if it were a Tabix file", 13, INK, "bold", SANS)
    c.rect(left_x, top, panel_w, panel_h, "#f6f8fa", 8, LINE)
    draw_w = 180
    x_of = lambda bp: left_x + panel_w - pad - 12 - draw_w + draw_w * (bp - s) / (e - s)
    first = top + (panel_h - row_h * len(walks)) / 2
    for k, r in enumerate(walks):
        y = first + row_h * k
        c.rect(left_x + pad, y + 2, panel_w - 2 * pad, row_h - 4, "white", 5, LINE)
        prefix = f"{parts['contig']} {r[1]} {r[2]} "
        c.say(left_x + pad + 10, y + row_h / 2 + 4, prefix, 10.5, MUTED)
        c.say(left_x + pad + 10 + 0.602 * 10.5 * len(prefix), y + row_h / 2 + 4, haplotype(r), 10.5, HAPLOTYPE_COLOURS[haplotype(r)][2], "bold")
        step_boxes(c, x_of, y + 5, piece_steps(rows, r), parts, HAPLOTYPE_COLOURS[haplotype(r)], OWN_NODE)

    file_label(c, right_x + 4, top - 11, parts, 13)
    c.rect(right_x, top, panel_w, panel_h, "#f6f8fa", 8, LINE)
    tile_x, tile_y, tile_w = right_x + pad, top + (panel_h - inner_h) / 2, panel_w - 2 * pad
    c.rect(tile_x, tile_y, tile_w, inner_h, HIGHLIGHT, 6, GOLD, 1.5)
    c.say(tile_x + 10, tile_y + 17, f"tile {unit[5]}", 12, INK, "bold", SANS)
    column_w = (tile_w - 16) / len(columns)
    for k, (label, colour, steps, users) in enumerate(columns):
        x0, y0 = tile_x + 8 + column_w * k, tile_y + 26
        c.rect(x0 + 2, y0, column_w - 4, row_h, "white", 5, colour if k else LINE, 1.5 if k else 1)
        c.say(x0 + 10, y0 + row_h / 2 + 4, label, 11, colour, "bold")
        boxes_w = column_w - 4 - 66
        x_of = lambda bp: x0 + 62 + boxes_w * (bp - s) / (e - s)
        step_boxes(c, x_of, y0 + 8, steps, parts, own_colours=OWN_NODE)
        mid = x0 + column_w / 2
        for u, r in enumerate(users):
            y = y0 + row_h + 22 + chip_h * u
            name = haplotype(r)
            c.rect(x0 + 16, y, column_w - 32, chip_h - 4, "white", 4, LINE)
            c.say(x0 + 24, y + 14, "walk", 10.5, INK, "bold")
            c.say(x0 + 24 + 0.602 * 10.5 * 5, y + 14, name, 10.5, HAPLOTYPE_COLOURS[name][2], "bold")
        if users:
            tip = y0 + row_h + 2
            c.out.append(f'<path d="M{mid:.1f},{y0 + row_h + 21} V{tip + 9}" fill="none" stroke="{ACCENT}" stroke-width="1.5"/>'
                         f'<path d="M{mid:.1f},{tip} l-4.5,8 h9 z" fill="{ACCENT}"/>')

    own = sorted({str(node) for _, interior, _ in routes.values() for node, _ in interior})
    named = f"node {', '.join(own)}"
    uses = sum(any(str(node) in own for node, _ in piece_steps(rows, r)) for r in walks)
    caption_y = top + panel_h + 22
    c.say(left_x + panel_w / 2, caption_y, f"every row complete: {named} written {TIMES.get(uses, f'{uses} times')}", 12, INK, font=SANS, anchor="middle")
    c.say(right_x + panel_w / 2, caption_y, f"{named} written once: the rows need their tile", 12, INK, font=SANS, anchor="middle")
    return c.svg(width, caption_y + 14)


def built(binary, tmp, gfa, options, prefix):
    """The lines of the files the tool writes for one of the figures' GFAs:
    the walk file's and its directory's, or the node and link index's."""
    out = f"{tmp}/{prefix}"
    subprocess.run([binary, FIGURES / f"{gfa}.gfa", *options, "-o", out], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not options:
        return read_rows(f"{out}.graph.bed.gz")
    walk_file = f"{out}.{REF}.walks.gz"
    with gzip.open(walk_file, "rt") as f:
        lines = [line.rstrip("\n").split("\t") for line in f]
    return lines, [line.split("\t") for line in Path(f"{walk_file}.idx").read_text().splitlines()]


README_PREFIX, EXAMPLE_PREFIX = "chr22", "example"


def generate(binary):
    with tempfile.TemporaryDirectory() as tmp:
        rows = built(binary, tmp, "overview", [], EXAMPLE_PREFIX)
        tile, _ = built(binary, tmp, TILE, WALK_OPTIONS, README_PREFIX)
        example = built(binary, tmp, EXAMPLE, WALK_OPTIONS, EXAMPLE_PREFIX)
    parts = walk_parts(*example, FIGURES / f"{EXAMPLE}.gfa", EXAMPLE_PREFIX)
    readme = tile_parts(tile, FIGURES / f"{TILE}.gfa", README_PREFIX)
    return misquoted(*example), {
        TILE: tile_svg(readme),
        "walks-why": why_svg(readme),
        EXAMPLE: example_svg(parts),
        "walks-rows": rows_svg(parts),
        "walks-bytes": bytes_svg(parts),
        "walks-departure": departure_svg(parts),
        "overview": overview_svg([r for r in rows if r[3] == "N"], [r for r in rows if r[3] == "L"], EXAMPLE_PREFIX),
    }


def main():
    args = [a for a in sys.argv[1:] if a != "--check"]
    if len(args) != 1:
        sys.exit(__doc__.strip())
    check = "--check" in sys.argv[1:]
    wrong, figures = generate(Path(args[0]).resolve())
    for page, line in wrong:
        print(f"{page}: not a line of {EXAMPLE}.gfa, its walk file or its directory: {line}")
    stale = [FIGURES / f"{figure}.svg" for figure in figures]
    stale = [svg for svg, drawing in zip(stale, figures.values()) if not svg.exists() or svg.read_text() != drawing]
    for svg in stale:
        if check:
            print(f"{svg}: differs from the tool's output")
        else:
            svg.write_text(figures[svg.stem])
    if check and stale:
        sys.exit("figures.py: docs/figures is stale; run scripts/figures.py <binary> to redraw it")
    if wrong:
        sys.exit(f"figures.py: a page misquotes {EXAMPLE}.gfa or its walk file")


if __name__ == "__main__":
    main()
