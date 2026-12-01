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
PREFIX = "hprc"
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


def overview_svg(node_lines, link_lines):
    """The graph on the reference's coordinates and, under it, each line of
    the file as a bar at the interval it is filed under beside the start of
    its text; the window crosses the bars of the lines its query returns."""
    seq, qstart, qend = QUERY
    q = run_query([r[:3] + r[4:] for r in node_lines], [r[:3] + r[4:] for r in link_lines])
    kept = [q["hits"][i] for i in sorted(q["kept"])]
    nodes = {r[4]: r for r in node_lines}
    ref = sorted((n for n in nodes if nodes[n][5] == "0"), key=lambda n: int(nodes[n][1]))
    alt = next(n for n in nodes if nodes[n][5] != "0")
    edges = [(r[4][:-1], r[5][:-1]) for r in link_lines]
    lo, hi = int(nodes[ref[0]][1]), int(nodes[ref[-1]][2])
    node_pale, node_ink = "#dafbe1", "#1a7f37"
    link_pale, link_ink = "#f3e8ff", "#8250df"
    region = f"{seq}:{qstart + 1}-{qend}"
    c, shade = Canvas(), Canvas()
    width, left, ax0, ax1, text_x, size = 640, 24, 64, 304, 336, 13
    x_of = lambda bp: ax0 + (ax1 - ax0) * (bp - lo) / (hi - lo)
    box_h, alt_y, ref_y, axis = 30, 40, 92, 136

    c.out.append(f'<defs><marker id="head" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">'
                 f'<path d="M0,0 L7,3.5 L0,7 z" fill="{link_ink}"/></marker></defs>')
    c.say(text_x, ref_y + box_h / 2 + 5, f"tabix {PREFIX}.graph.bed.gz {region}", 13, weight="bold")

    box = {n: (x_of(int(nodes[n][1])) + 8, x_of(int(nodes[n][2])) - 8, ref_y) for n in ref}
    into, out_ = next(a for a, b in edges if b == alt), next(b for a, b in edges if a == alt)
    middle = (box[into][1] + box[out_][0]) / 2
    box[alt] = (middle - 24, middle + 24, alt_y)
    for a, b in edges:
        (a0, a1, ay), (b0, b1, by) = box[a], box[b]
        start, end = ((a1, ay + box_h / 2), (b0, by + box_h / 2)) if ay == by else (
            ((a0 + a1) / 2, ay), (b0, by + box_h / 2)) if ay > by else ((a1, ay + box_h / 2), ((b0 + b1) / 2, by))
        c.out.append(f'<line x1="{start[0]:.1f}" y1="{start[1]:.1f}" x2="{end[0]:.1f}" y2="{end[1]:.1f}" '
                     f'stroke="{link_ink}" stroke-width="2" marker-end="url(#head)"/>')
    alt_pale, _, alt_ink = ORANGE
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

    def table(y, rows, returned, shown, label, colours):
        """Each line's bar and its first `shown` fields under the label of
        the last of them; returns the y of the last line."""
        cw = 0.602 * size
        widths = [max(len(r[i]) for r in rows) for i in range(shown)]
        xs = [text_x + (sum(widths[:i]) + 1.6 * i) * cw for i in range(len(widths))]
        c.say(xs[0], y, "filed under", 11, MUTED, font=SANS)
        c.say(xs[4], y, label, 11, MUTED, font=SANS)
        for k, r in enumerate(rows):
            y += 22
            hit = returned(r)
            pale, dark = colours(r)
            a, b = x_of(int(r[1])), x_of(int(r[2]))
            c.rect(a + 1, y - 10, b - a - 2, 10, pale if hit else "white", 2, dark if hit else GREY)
            if hit:
                c.rect(text_x - 6, y - 15, xs[-1] + widths[-1] * cw - text_x + 12, 21, pale, 3)
            for x, cell in zip(xs, r):
                c.say(x, y, cell, size, INK if hit else GREY, "bold" if hit else "normal")
        return y

    y = table(180, node_lines, lambda r: r[4] in q["returned"], 5, "node", lambda r: node_colours(r[4]))
    y = table(y + 38, link_lines, lambda r: r[:3] + r[4:] in kept, 6, "link", lambda r: (link_pale, link_ink))
    shade.rect(x_of(qstart), 10, x_of(qend) - x_of(qstart), y - 4, HIGHLIGHT)
    c.out.insert(0, "\n".join(shade.out))
    return c.svg(width, y + 22)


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

    def rect(self, x, y, w, h, fill, rx=0, stroke=None, width=1):
        stroked = f' stroke="{stroke}" stroke-width="{width}"' if stroke else ""
        self.out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}"{stroked}/>')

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
HAPLOTYPE_COLOURS = {"CHM13#0": BLUE, "HG002#1": ORANGE, "HG002#2": VIOLET, "HG003#1": GREEN}
ACCENT, GOLD, DARK_GOLD = "#0b7285", "#d4a72c", "#9a6700"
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


def walk_parts(lines, directory, gfa):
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
        "contig": contigs[ref][0],
        "tile": next(int(f.split(":")[-1]) for f in lines[0] if f.startswith("tile:")),
        "length": sum(lengths[n] for n in reference),
        "spans": spans,
        "lengths": lengths,
        "haplotypes": [(name, detours(spans, [str(n) for n in paths[name]])) for name in paths if name != ref],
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
        spec = dict(bold=(1, 2, 3, 4, 6, 8, 9, 11, 12, 14), grey=(0, 7, 10, 13),
                    glosses=[(1, f">{leave} to >{rejoin}", 0), (6, f"{row[6]} bp of its own", 1),
                             (8, f"leaves {row[8]}", 0), (11, f"rejoins {row[11]}", 0), (14, "own steps' tile", 1)],
                    colours={4: own, 6: own, 8: ACCENT, 9: ACCENT, 11: ACCENT, 12: ACCENT})
    return spec


def decoded_routes(unit, rows):
    """A tile's route rows, by row, as entry, interior and exit handles."""
    return dict(zip((tuple(r) for r in rows if r[3] == "route"), tile_routes(rows))) if unit[4] == "tile" else {}


def unit_rows(c, x, y, unit, rows, spans, kinds=None):
    """A unit's #unit line and its rows, the first-look columns bold and
    glossed; returns the y below them."""
    mono_row(c, x, y, unit, bold=(4, 5), grey=(1,))
    y += 22
    routes = decoded_routes(unit, rows)
    for r in rows:
        if not kinds or r[3] in kinds:
            y = mono_row(c, x, y, r, **glossed(r, routes, spans))[1] + 20
    return y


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


def hug(c, x_of, y, colours, dips, depth, parts):
    """A haplotype's line along the reference, dipping to a box of its own
    nodes wherever it walks away from it."""
    fill, _, stroke = colours
    d, boxes = f"M{x_of(0):.1f},{y:.1f}", []
    for leave, rejoin, own in dips:
        xl, xr = x_of(leave), x_of(rejoin)
        ramp = min(18, (xr - xl) / 4)
        w = max(min(x_of(sum(parts["lengths"][n] for n in own)) - x_of(0), xr - xl - 2 * ramp - 8),
                6.5 * len(" ".join(own)) + 9)
        b0, b1 = (xl + xr - w) / 2, (xl + xr + w) / 2
        d += (f" L{xl:.1f},{y:.1f} C{xl + ramp / 2:.1f},{y:.1f} {xl + ramp / 2:.1f},{y + depth:.1f} {xl + ramp:.1f},{y + depth:.1f}"
              f" L{xr - ramp:.1f},{y + depth:.1f} C{xr - ramp / 2:.1f},{y + depth:.1f} {xr - ramp / 2:.1f},{y:.1f} {xr:.1f},{y:.1f}")
        boxes += [(b0, b1, " ".join(own))] if own else []
    c.path(f"{d} L{x_of(parts['length']):.1f},{y:.1f}", stroke)
    for b0, b1, label in boxes:
        node_box(c, b0, b1, y + depth - 9, 18, label, fill, stroke)




def lane_y(top, lane):
    return top + 116 + 14 * lane


def graph_over_tiles(c, x_of, left, top, parts):
    """The tiles, the contig's ruler and the reference's nodes, then each
    haplotype as a lane, those that stay on the reference first and the
    widest detour last, so a narrow detour nests inside a wide one; returns
    the y below the lowest node."""
    ruler(c, x_of, top + 52, parts)
    y_ref = top + 82
    reference_boxes(c, x_of, y_ref, parts)
    c.say(left, y_ref + 15, f"{REF}#0", 11.5, REF_STROKE, "bold")
    widest = lambda dips: max((rejoin - leave for leave, rejoin, _ in dips), default=0)
    lanes = sorted(parts["haplotypes"], key=lambda h: widest(h[1]))
    bottom, dipping = y_ref + 34, 0
    for lane, (name, dips) in enumerate(lanes):
        y, depth = lane_y(top, lane), 36 + 24 * dipping
        hug(c, x_of, y, HAPLOTYPE_COLOURS[name], dips, depth, parts)
        c.say(left, y + 4, name, 11.5, HAPLOTYPE_COLOURS[name][2], "bold")
        dipping += bool(dips)
        bottom = max(bottom, y + (depth + 9 if dips else 0))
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


def unit_bar(c, x_of, left, right, y, parts, lit, offsets=False):
    """The data file as a bar of its units, each tile and its departures
    under their stretch of the reference and the lit ones bold, with each
    unit's byte offset under its left edge where asked; returns the y
    below the bar."""
    h = 34
    blocks = [(left, x_of(0), "header", "", False, 0)]
    for start, end in sorted({(int(e[2]), int(e[3])) for e in parts["table"]}):
        units = [e for e in parts["table"] if (int(e[2]), int(e[3])) == (start, end)]
        share = (x_of(end) - x_of(start)) / len(units)
        blocks += [(x_of(start) + share * k, x_of(start) + share * (k + 1),
                    *((f"tile {e[5]}", "") if e[4] == "tile" else (e[4], f"{start}-{end}")), lit(e), int(e[6]))
                   for k, e in enumerate(units)]
    blocks.append((x_of(parts["length"]), right, "table", "", False, int(parts["directory"][2][1])))
    for a, b, kind, name, bold, offset in blocks:
        c.rect(a + 1, y, b - a - 2, h, "none", 3, LINE)
        weight = "bold" if bold else "normal"
        c.say((a + b) / 2, y + (15 if name else 21), kind, 10, INK, weight, anchor="middle")
        c.say((a + b) / 2, y + 27, name, 10, INK, weight, anchor="middle")
        if offsets:
            c.say(a + 1, y + h + 12, str(offset), 9, MUTED, anchor="middle")
    return y + h + (12 if offsets else 0)


def example_svg(parts):
    """The graph over the walk file as a bar of its units, each tile and
    its departures under their stretch of the reference; the window's two
    units are shaded with the graph above them."""
    c, shade = Canvas(), Canvas()
    width, left, x0 = 900, 24, 160
    x_of = lambda bp: x0 + (width - 110 - x0) * bp / parts["length"]
    bottom = graph_over_tiles(c, x_of, left, 10, parts)
    name_y = bottom + 38
    c.say(left, name_y, f"{PREFIX}.{REF}.walks.gz", 12, weight="bold")
    label_y = unit_bar(c, x_of, left, width - left, name_y + 12, parts, lambda e: e in parts["entries"]) + 20
    c.say((x_of(WINDOW[0]) + x_of(WINDOW[1])) / 2, label_y, "one request", 11.5, INK, "bold", SANS, "middle")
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
    """Where a window's bytes are: the reference over its tiles, the data
    file as a bar of its units under their stretches, and the two lookups
    that find the window's units. The .idx line gives the table, and the
    table gives the units, which one request fetches."""
    c, shade = Canvas(), Canvas()
    width, left, x0 = 900, 24, 160
    x_of = lambda bp: x0 + (width - 110 - x0) * bp / parts["length"]
    ruler(c, x_of, 62, parts)
    reference_boxes(c, x_of, 92, parts)
    c.say(left, 107, f"{REF}#0", 11.5, REF_STROKE, "bold")
    data = f"{PREFIX}.{REF}.walks.gz"
    c.say(left, 150, data, 12, weight="bold")
    bar, h = 162, 34
    lit0, lit1 = x_of(WINDOW[0]), x_of(WINDOW[1])
    table0, table1 = x_of(parts["length"]), width - left
    c.rect(lit0 + 1, bar, lit1 - lit0 - 2, h, "#ffe066", 3)
    unit_bar(c, x_of, left, table1, bar, parts, lambda e: e in parts["entries"])
    c.rect(lit0 + 1, bar, lit1 - lit0 - 2, h, "none", 3, GOLD, 1.5)
    c.rect(table0 + 1, bar, table1 - table0 - 2, h, "none", 3, ACCENT, 1.5)
    label_y = bar + h + 26
    c.say((lit0 + lit1) / 2, label_y, f"one request, {byte_range(*parts['request'])}", 11.5, INK, "bold", SANS, "middle")
    mid = (table0 + table1) / 2
    out_x, in_x, run = mid - 16, mid + 16, label_y - 4
    hop(c, f"M{out_x:.1f},{bar + h + 2} V{run - 8:.1f} Q{out_x:.1f},{run:.1f} {out_x - 8:.1f},{run:.1f} H{lit1 + 18:.1f}",
        (lit1 + 8, run), "left", DARK_GOLD, 2, ((lit1 + out_x) / 2, run))
    idx_y = label_y + 50
    c.say(left, idx_y, f"{data}.idx", 12, weight="bold")
    sequence = parts["directory"][2]
    line_x = left + 0.602 * 12 * (len(data) + 6)
    end = mono_row(c, line_x, idx_y, sequence, 11.5, bold=(1, 2), colours={1: ACCENT, 2: ACCENT})[0]
    run = idx_y - 4
    hop(c, f"M{end + 12:.1f},{run:.1f} H{in_x - 8:.1f} Q{in_x:.1f},{run:.1f} {in_x:.1f},{run - 8:.1f} V{bar + h + 12}",
        (in_x, bar + h + 2), "up", ACCENT, 1, ((end + in_x) / 2, run))
    window_shade(shade, x_of, 10, label_y + 12, window_label(parts))
    c.out.insert(0, "\n".join(shade.out))
    return c.svg(width, idx_y + 20)


def step_boxes(c, x_of, y, steps, parts, fill, stroke):
    """A row's steps as boxes on one line: a reference node at its place,
    and nodes off the reference between the reference nodes either side."""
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
    c.line(boxes[0][1], y + h / 2, boxes[-1][0], y + h / 2, stroke, 3)
    for x0, x1, label in boxes:
        node_box(c, x0, x1, y, h, label, fill, stroke)


def rows_svg(parts):
    """The rows of the window's tile, the columns to read first in bold over
    what they say, each row beside the steps it gives."""
    c = Canvas()
    width, left = 900, 24
    unit, rows = parts["tile_unit"]
    s, e = WINDOW
    x_of = lambda bp: 590 + (width - left - 590) * (bp - s) / (e - s)
    routes = decoded_routes(unit, rows)
    y = 28
    mono_row(c, left, y, unit, bold=(4, 5), grey=(1,))
    c.line(x_of(s), y - 4, x_of(e), y - 4, width=1.2)
    for bp in (s, e):
        c.line(x_of(bp), y - 4, x_of(bp), y + 1)
        c.say(x_of(bp), y - 10, str(bp), 10, MUTED, anchor="middle")
    c.say((x_of(s) + x_of(e)) / 2, y - 10, parts["contig"], 10, MUTED, "bold", SANS, "middle")
    y += 30
    for r in rows:
        kind = r[3]
        if kind == "ref":
            step_boxes(c, x_of, y - 14, tile_reference(rows), parts, REF_FILL, REF_STROKE)
        elif kind == "route":
            entry, interior, exit_ = routes[tuple(r)]
            step_boxes(c, x_of, y - 14, [entry, *interior, exit_], parts, REF_FILL, REF_STROKE)
        elif kind == "walk":
            fill, _, stroke = HAPLOTYPE_COLOURS[r[4].rsplit("#", 1)[0]]
            step_boxes(c, x_of, y - 14, piece_steps(rows, r), parts, fill, stroke)
        y = mono_row(c, left, y, r, **glossed(r, routes, parts["spans"]))[1] + 22
    return c.svg(width, y - 14)


LEAVE = "walks-leave"


def leave_svg(parts):
    """A path that leaves the reference in one tile and rejoins it in the
    next: the graph over its tiles with the two breakpoints dotted and the
    row's stretch ruled under it, the file's units with the departures
    units lit, and the departure row both hold, each field in the colour
    of the mark that draws it."""
    c = Canvas()
    width, left, x0 = 900, 24, 160
    x_of = lambda bp: x0 + (width - 110 - x0) * bp / parts["length"]
    bottom = graph_over_tiles(c, x_of, left, 10, parts)
    row = parts["departures_unit"][1][0]
    for bp in (row[8], row[11]):
        c.out.append(f'<circle cx="{x_of(int(bp)):.1f}" cy="{lane_y(10, 0)}" r="5" fill="{ACCENT}" stroke="white" stroke-width="1.5"/>')
    a, b, rule = x_of(int(row[1])), x_of(int(row[2])), bottom + 14
    c.line(a, rule, b, rule, INK, 1.5)
    for x in (a, b):
        c.line(x, rule - 4, x, rule + 4, INK, 1.5)
    name_y = rule + 30
    c.say(left, name_y, f"{PREFIX}.{REF}.walks.gz", 12, weight="bold")
    units = [e for e in parts["table"] if e[4] == "departures"]
    lit = [x_of(int(e[2])) + (x_of(int(e[3])) - x_of(int(e[2]))) / 2 * [u for u in parts["table"] if u[2:4] == e[2:4]].index(e)
           for e in units]
    share = (x_of(int(units[0][3])) - x_of(int(units[0][2]))) / 2
    for x in lit:
        c.rect(x + 1, name_y + 12, share - 2, 34, HIGHLIGHT, 3)
    y = unit_bar(c, x_of, left, width - left, name_y + 12, parts, lambda e: e in units) + 34
    for x in lit:
        c.rect(x + 1, name_y + 12, share - 2, 34, "none", 3, GOLD, 1.5)
    c.rect(left - 6, y - 14, 0.602 * 11.5 * (sum(len(f) + 2 for f in row) - 2) + 12, 21, "white", 3, GOLD, 1.5)
    y = mono_row(c, left + 6, y, row, **glossed(row, {}, parts["spans"]))[1]
    return c.svg(width, y + 16)


TILE = "walks-tile"


def tile_parts(lines, gfa):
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
    return {
        "contig": contigs[ref][0],
        "tile": next(int(f.split(":")[-1]) for f in lines[0] if f.startswith("tile:")),
        "length": sum(lengths[n] for n in reference),
        "spans": spans,
        "lengths": lengths,
        "haplotypes": [(name, detours(spans, [str(n) for n in paths[name]])) for name in paths if name != ref],
        "tiles": [(int(f[2]), int(f[3])) for f in entries],
        "bytes": byte_range(int(window[6]), int(window[7])),
    }


def tile_svg(parts):
    """The graph along the reference with each haplotype as a lane, over
    the file as a bar of its units, each tile under its stretch of the
    reference; the window's tile is shaded down to its byte range."""
    c, shade = Canvas(), Canvas()
    width, left, x0 = 800, 24, 130
    x_of = lambda bp: x0 + (width - 110 - x0) * bp / parts["length"]
    spans, tile = parts["spans"], parts["tile"]
    axis = 40
    c.say(left, axis + 4, parts["contig"], 12, MUTED, "bold")
    c.line(x_of(0), axis, x_of(parts["length"]), axis, LINE)
    for bp in range(0, parts["length"] + 1, tile):
        c.line(x_of(bp), axis - 5, x_of(bp), axis, MUTED)
        c.say(x_of(bp), axis - 10, str(bp), 11, MUTED, anchor="middle")
    y, box_h, own_h = axis + 14, 64, 22
    for start, end in spans.values():
        c.rect(x_of(start) + 2, y, x_of(end) - x_of(start) - 4, box_h, REF_FILL, 5, REF_STROKE, 1.2)
    lane = lambda k: y + 18 + 14 * k
    c.path(f"M{x_of(0) + 8:.1f},{lane(0)} L{x_of(parts['length']) - 8:.1f},{lane(0)}", REF_STROKE)
    c.say(left, lane(0) + 4, f"{REF}#0", 12, REF_STROKE, "bold")
    lanes = sorted(parts["haplotypes"], key=lambda h: bool(h[1]))
    own_y = y + box_h + 8
    for k, (name, dips) in enumerate(lanes, 1):
        fill, _, stroke = HAPLOTYPE_COLOURS[name]
        ly = lane(k)
        d = f"M{x_of(0) + 8:.1f},{ly}"
        for leave, rejoin, nodes in dips:
            xl, xr, low = x_of(leave), x_of(rejoin), own_y + own_h / 2
            w = min(x_of(sum(parts["lengths"][n] for n in nodes)) - x_of(0), xr - xl - 22)
            c.rect((xl + xr - w) / 2, own_y, w, own_h, fill, 5, stroke, 1.2)
            d += (f" L{xl - 8:.1f},{ly} C{xl:.1f},{ly} {xl:.1f},{low:.1f} {xl + 8:.1f},{low:.1f}"
                  f" L{xr - 8:.1f},{low:.1f} C{xr:.1f},{low:.1f} {xr:.1f},{ly} {xr + 8:.1f},{ly}")
        c.path(f"{d} L{x_of(parts['length']) - 8:.1f},{ly}", stroke)
        c.say(left, ly + 4, name, 12, stroke, "bold")
    top = own_y + own_h + 34
    c.say(left, top, f"{PREFIX}.{REF}.walks.gz", 12.5, INK, "bold")
    bar, bar_h = top + 12, 30
    blocks = [(left, x_of(0), "header", False)]
    blocks += [(x_of(a), x_of(b), f"tile {a}-{b}", a == WINDOW[0]) for a, b in parts["tiles"]]
    blocks += [(x_of(parts["length"]), width - left, "table", False)]
    for a, b, label, lit in blocks:
        c.rect(a + 2, bar, b - a - 4, bar_h, "#ffe066" if lit else "white", 5, "#d4a72c" if lit else LINE, 1.2)
        c.say((a + b) / 2, bar + 20, label, 12, INK if lit else MUTED, "bold" if lit else "normal", anchor="middle")
    label_y = bar + bar_h + 22
    mid = (x_of(WINDOW[0]) + x_of(WINDOW[1])) / 2
    c.say(mid, label_y, parts["bytes"], 12, INK, "bold", anchor="middle")
    table_x = (x_of(parts["length"]) + width - left) / 2
    tip = mid + 4.2 * len(parts["bytes"]) + 10
    c.out.append(f'<path d="M{table_x:.1f},{bar + bar_h + 2} V{label_y - 10} Q{table_x:.1f},{label_y - 4} {table_x - 8:.1f},{label_y - 4} '
                 f'H{tip + 8:.1f}" fill="none" stroke="{MUTED}" stroke-width="1.4"/>'
                 f'<path d="M{tip + 9:.1f},{label_y - 9} l-9,5 l9,5 z" fill="{MUTED}"/>')
    bottom = label_y + 12
    shade.rect(x_of(WINDOW[0]), axis - 26, x_of(WINDOW[1]) - x_of(WINDOW[0]), bottom - axis + 26, HIGHLIGHT, 4)
    c.out.insert(0, "\n".join(shade.out))
    return c.svg(width, bottom + 12)


def built(binary, tmp, gfa, options):
    """The lines of the files the tool writes for one of the figures' GFAs:
    the walk file's and its directory's, or the node and link index's."""
    out = f"{tmp}/{PREFIX}"
    subprocess.run([binary, FIGURES / f"{gfa}.gfa", *options, "-o", out], check=True,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    if not options:
        return read_rows(f"{out}.graph.bed.gz")
    walk_file = f"{out}.{REF}.walks.gz"
    with gzip.open(walk_file, "rt") as f:
        lines = [line.rstrip("\n").split("\t") for line in f]
    return lines, [line.split("\t") for line in Path(f"{walk_file}.idx").read_text().splitlines()]


def generate(binary):
    with tempfile.TemporaryDirectory() as tmp:
        rows = built(binary, tmp, "overview", [])
        tile, _ = built(binary, tmp, TILE, WALK_OPTIONS)
        example = built(binary, tmp, EXAMPLE, WALK_OPTIONS)
        leave = built(binary, tmp, LEAVE, WALK_OPTIONS)
    parts = walk_parts(*example, FIGURES / f"{EXAMPLE}.gfa")
    return misquoted(*example), {
        TILE: tile_svg(tile_parts(tile, FIGURES / f"{TILE}.gfa")),
        EXAMPLE: example_svg(parts),
        "walks-rows": rows_svg(parts),
        "walks-bytes": bytes_svg(parts),
        "walks-leave-figure": leave_svg(walk_parts(*leave, FIGURES / f"{LEAVE}.gfa")),
        "overview": overview_svg([r for r in rows if r[3] == "N"], [r for r in rows if r[3] == "L"]),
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
