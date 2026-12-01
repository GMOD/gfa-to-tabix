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
import math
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
HIGHLIGHT, FETCHED, PANEL = "#fff3b0", "#ffe066", "#f6f8fa"
OWN_NODE = BLUE


def read_rows(path):
    with gzip.open(path, "rt") as f:
        return [line.rstrip("\n").split("\t") for line in f if not line.startswith("#")]


def overlaps(row):
    seq, qstart, qend = QUERY
    return row[0] == seq and int(row[1]) < qend and int(row[2]) > qstart


def overview_svg(node_lines, link_lines, prefix):
    """The graph on the reference's coordinates, the bubble of the node off
    the reference in a box whose foot on the axis is the range that node's
    row is filed under, and the region asked for as a band. Beside it the
    file's node rows whole, those the query returns lit, and the filed range
    of the node off the reference in a chip like the box."""
    seq, qstart, qend = QUERY
    nodes = {r[4]: r for r in node_lines}
    ref = sorted((n for n in nodes if nodes[n][5] == "0"), key=lambda n: int(nodes[n][1]))
    alt = next(n for n in nodes if nodes[n][5] != "0")
    edges = [(r[4][:-1], r[5][:-1]) for r in link_lines]
    lo, hi = int(nodes[ref[0]][1]), int(nodes[ref[-1]][2])
    region = f"{seq}:{qstart + 1}-{qend}"
    c = Canvas()
    ax0, ax1, axis, box_h, alt_y, ref_y, top = 70, 430, 148, 28, 40, 100, 30
    x_of = lambda bp: ax0 + (ax1 - ax0) * (bp - lo) / (hi - lo)
    e0, e1 = x_of(int(nodes[alt][1])), x_of(int(nodes[alt][2]))
    c.out.append(f'<path d="M{e0:.1f},{axis} V{top + 8} Q{e0:.1f},{top} {e0 + 8:.1f},{top} H{e1 - 8:.1f} '
                 f'Q{e1:.1f},{top} {e1:.1f},{top + 8} V{axis}" fill="{PANEL}" stroke="{INK}" stroke-width="1.2"/>')
    q0, q1 = x_of(qstart), x_of(qend)
    chip_w = max(q1 - q0 + 24, 0.602 * 13 * len(region) + 16)
    c.rect(q0, top - 8, q1 - q0, axis + 22 - top, HIGHLIGHT, opacity=0.85)
    c.rect((q0 + q1 - chip_w) / 2, axis + 20, chip_w, 22, HIGHLIGHT, 4)
    c.say((q0 + q1) / 2, axis + 35.5, region, 13, weight="bold", anchor="middle")
    c.line(x_of(lo), axis, x_of(hi), axis)
    c.line(e0, axis, e1, axis, INK, 4)
    c.say(x_of(lo) - 12, axis + 4, seq, 13, weight="bold", anchor="end")
    for bp in range(lo, hi + 1, 10):
        c.line(x_of(bp), axis, x_of(bp), axis + 5)
        c.say(x_of(bp), axis + 18, str(bp), 12, MUTED, font=SANS, anchor="middle")
    c.say(e1, axis + 35.5, f"{alt} filed under {seq} {nodes[alt][1]}-{nodes[alt][2]}", 11, MUTED, font=SANS, anchor="end")

    box = {n: (x_of(int(nodes[n][1])) + 5, x_of(int(nodes[n][2])) - 5, ref_y) for n in ref}
    into, out_ = next(a for a, b in edges if b == alt), next(b for a, b in edges if a == alt)
    middle, half = (box[into][1] + box[out_][0]) / 2, (box[into][1] - box[into][0]) / 2
    box[alt] = (middle - half, middle + half, alt_y)
    alt_pale, _, alt_ink = BLUE
    for a, b in edges:
        (a0, a1, ay), (b0, b1, by) = box[a], box[b]
        if ay == by:
            arrow(c, [(a1, ay + box_h / 2), (b0 - 1, by + box_h / 2)], REF_STROKE, 1.5)
        elif ay > by:
            curve_arrow(c, (a1 - 8, ay), (a1 - 8, ay - 26), (a1 - 4, by + box_h / 2), (b0 - 1, by + box_h / 2), alt_ink, 1.5)
        else:
            curve_arrow(c, (a1 + 1, ay + box_h / 2), (a1 + 16, ay + box_h / 2), (b0 + 10, by - 26), (b0 + 10, by - 1), alt_ink, 1.5)
    for n, (x0, x1, y) in box.items():
        pale, ink = (alt_pale, alt_ink) if n == alt else (REF_FILL, REF_STROKE)
        node_box(c, x0, x1, y, box_h, n, pale, ink)
    c.say(middle, alt_y + box_h + 16, nodes[alt][6], 12, alt_ink, "bold", SANS, "middle")

    size, px, py = 13, ax1 + 36, 8
    cw = 0.602 * size
    heads = (("filed under", 0, 2), ("node", 4, 4), ("rank", 5, 5), ("own coordinate", 6, 8))
    widths = [max(len(r[i]) for r in node_lines) for i in range(len(node_lines[0]))]
    for label, first, last in heads:
        if first == last:
            widths[first] = max(widths[first], round(6.6 * len(label) / cw))
    xs = [px + 12 + (sum(widths[:i]) + 1.7 * i) * cw for i in range(len(widths))]
    centred = {first for _, first, last in heads if first == last}
    anchors = ["middle" if i in centred else "end" if all(r[i].isdigit() for r in node_lines) else "start"
               for i in range(len(widths))]
    right = lambda i: xs[i] + widths[i] * cw
    pw = max(right(len(widths) - 1) + 12, px + 12 + cw * len(f"{prefix}.graph.bed.gz") + 90) - px
    ph = 54 + 26 * len(node_lines)
    c.rect(px, py, pw, ph, PANEL, 6, LINE)
    c.say(px + 12, py + 20, f"{prefix}.graph.bed.gz", size, weight="bold")
    c.say(px + pw - 10, py + 20, "node rows", 12, MUTED, font=SANS, anchor="end")
    for label, first, last in heads:
        c.say((xs[first] + right(last)) / 2, py + 44, label, 12, MUTED, font=SANS, anchor="middle")
    for k, r in enumerate(node_lines):
        y = py + 66.5 + 26 * k
        hit = overlaps(r)
        if hit:
            c.rect(px + 6, y - 16.5, pw - 12, 24, FETCHED, 4, GOLD)
        if r[4] == alt:
            c.rect(xs[0] - 4, y - 13.5, right(2) - xs[0] + 8, 18, PANEL, 3, INK)
        for i, cell in enumerate(r):
            ink = alt_ink if r[4] == alt and i in (4, 6, 7, 8) else INK if hit else GREY
            x = {"start": xs[i], "middle": (xs[i] + right(i)) / 2, "end": right(i)}[anchors[i]]
            c.say(x, y, cell, size, ink, "bold" if hit else "normal", anchor=anchors[i])
    return c.svg(px + pw + 14, py + ph + 8)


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

    def rect(self, x, y, w, h, fill, rx=0, stroke=None, width=1, opacity=None, dashed=False):
        stroked = f' stroke="{stroke}" stroke-width="{width}"' if stroke else ""
        faded = f' opacity="{opacity}"' if opacity else ""
        dashes = ' stroke-dasharray="4 3"' if dashed else ""
        self.out.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}"{stroked}{faded}{dashes}/>')

    def line(self, x1, y1, x2, y2, stroke=MUTED, width=1, dashes=None):
        dashed = f' stroke-dasharray="{dashes}"' if dashes else ""
        self.out.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="{stroke}" '
                        f'stroke-width="{width}" stroke-linecap="round"{dashed}/>')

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


def span(offset, length):
    return f"{offset}-{offset + length - 1}"


def byte_range(offset, length):
    return f"bytes {span(offset, length)}"


WALK_OPTIONS = ["--walks", "--refs", REF, "--tile", "30"]
WINDOW = (30, 60)
GREY, LINE = "#9aa3ad", "#d0d7de"
HAPLOTYPE_COLOURS = {"CHM13#0": BLUE, "HG002#1": ORANGE, "HG002#2": VIOLET, "HG003#1": GREEN,
                     "HG00733#1": VIOLET, "HG01106#1": GREEN}
ACCENT, GOLD = "#0b7285", "#d4a72c"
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


def file_units(table, directory):
    """The data file's units in byte order as (label, offset, length,
    entry): the header and the table from the directory, the table's
    entries, and the BGZF EOF block after the last."""
    total = next(int(f.split(":")[-1]) for f in directory[0] if f.startswith("bytes:"))
    header = next(f for f in directory if f[0] == "#header")
    units = [("header", int(header[1]), int(header[2]), None)]
    units += [(f"tile {e[5]}" if e[4] == "tile" else e[4], int(e[6]), int(e[7]), e) for e in table]
    units += [("table", int(f[1]), int(f[2]), None) for f in directory[1:] if f[0] != "#header"]
    units.sort(key=lambda u: u[1])
    end = units[-1][1] + units[-1][2]
    units.append(("EOF", end, total - end, None))
    if any(a[1] + a[2] != b[1] for a, b in zip(units, units[1:])):
        sys.exit("figures.py: the read figure expects the units of one sequence end to end")
    return units, total


def walk_parts(lines, directory, gfa, prefix):
    """What the walk figures draw: the GFA's W lines, the reference's nodes,
    each haplotype's detours, the walk file's units, and the two units a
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
    held = {(int(unit[2]), int(unit[3])): rows for unit, rows in units if unit[4] == "departures"}
    in_file, total = file_units(table, directory)
    return {
        "data": f"{prefix}.{REF}.walks.gz",
        "contig": contigs[ref][0],
        "tile": next(int(f.split(":")[-1]) for f in lines[0] if f.startswith("tile:")),
        "length": sum(lengths[n] for n in reference),
        "spans": spans,
        "lengths": lengths,
        "haplotypes": [(name, detours(spans, [str(n) for n in paths[name]])) for name in paths if name != ref],
        "departures": held,
        "holders": {stretch: sorted({r[4].rsplit("#", 1)[0] for r in rows}) for stretch, rows in held.items()},
        "directory": directory,
        "table": table,
        "units": in_file,
        "bytes": total,
        "tile_unit": tile,
        "departures_unit": departures,
        "entries": entries,
        "request": (first, last - first),
    }


def decoded_routes(unit, rows):
    """A tile's route rows, by row, as entry, interior and exit handles."""
    return dict(zip((tuple(r) for r in rows if r[3] == "route"), tile_routes(rows))) if unit[4] == "tile" else {}


def window_label(parts):
    return f"{parts['contig']}:{WINDOW[0] + 1}-{WINDOW[1]}"


def node_box(c, x0, x1, y, h, label, fill, stroke):
    c.rect(x0 + 1.5, y, x1 - x0 - 3, h, fill, 4, stroke, 1.2)
    c.say((x0 + x1) / 2, y + h / 2 + 4, label, 11, INK, "bold", SANS, "middle")


def hug(c, x_of, y, colours, dips, depth, parts):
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
    for b0, b1, label in boxes:
        node_box(c, b0, b1, y + depth - 9, 18, label, fill, stroke)


def lane_order(haplotypes):
    """The haplotypes that stay on the reference first, narrowest skip
    first, and those that dip to nodes of their own last, so no dip crosses
    another lane."""
    widest = lambda dips: max((rejoin - leave for leave, rejoin, _ in dips), default=0)
    return sorted(haplotypes, key=lambda h: (dips_down(h[1]), widest(h[1])))


def dips_down(dips):
    return any(own for _, _, own in dips)


def lanes(c, x_of, left, y, parts):
    """Each haplotype as a lane under the reference from y down, its name
    at the left in its colour. Returns the y below the lowest mark."""
    bottom, dipping = y, 0
    for k, (name, dips) in enumerate(lane_order(parts["haplotypes"])):
        ly, depth = y + 14 * k, 30 + 24 * dipping
        hug(c, x_of, ly, HAPLOTYPE_COLOURS[name], dips, depth, parts)
        c.say(left, ly + 4, name, 11.5, HAPLOTYPE_COLOURS[name][2], "bold")
        dipping += dips_down(dips)
        bottom = max(bottom, ly + (depth + 9 if dips_down(dips) else 4))
    return bottom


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


def holder(parts, stretch):
    """The one haplotype whose rows the departures unit of a stretch holds."""
    holders = parts["holders"][stretch]
    if len(holders) != 1:
        sys.exit("figures.py: the walk figures expect a departures unit to hold one haplotype's rows")
    return holders[0]


def departures_box(c, x0, x1, y, h, name, lit):
    """A departures unit, outlined in the colour of the haplotype whose row
    it holds, labelled with its kind over that haplotype's name."""
    ink = HAPLOTYPE_COLOURS[name][2]
    c.rect(x0, y, x1 - x0, h, FETCHED if lit else "white", 3, ink, 1.5)
    c.say((x0 + x1) / 2, y + 14, "departures", 10.5, INK, "bold" if lit else "normal", anchor="middle")
    c.say((x0 + x1) / 2, y + 27, name, 10.5, ink, "bold", anchor="middle")


def leave_and_rejoin(row, spans):
    """The reference nodes a departure row leaves from and rejoins at."""
    leave = next(n for n, (_, end) in spans.items() if end == int(row[8]))
    rejoin = next(n for n, (start, _) in spans.items() if start == int(row[11]))
    return leave, rejoin


def example_svg(parts):
    """The walk file's tiles as panels in a row, each holding its stretch
    of the graph: the reference's nodes, and each haplotype as a lane under
    them that runs on from panel to panel. Under each tile its departures
    unit, holding a small picture of the jump its row carries. The window's
    tile and departures unit are lit."""
    c, back = Canvas(), Canvas()
    width, left, x0, pw, gap, pad, top = 900, 20, 124, 228, 30, 9, 44
    tile, count = parts["tile"], -(-parts["length"] // parts["tile"])
    lit = WINDOW[0] // tile
    panel_x = lambda k: x0 + (pw + gap) * k
    x_in = lambda k, bp: panel_x(k) + pad + (pw - 2 * pad) * (bp - tile * k) / tile
    x_of = lambda bp: x_in(min(bp // tile, count - 1), bp)
    y_ref = top + 30
    for n, (start, end) in parts["spans"].items():
        k = start // tile
        node_box(c, x_in(k, start), x_in(k, end), y_ref, 22, n, REF_FILL, REF_STROKE)
    c.say(left, y_ref + 15, f"{REF}#0", 11.5, REF_STROKE, "bold")
    bottom = lanes(c, x_of, left, y_ref + 38, parts) + 10
    unit_y, unit_h, unit_w = bottom + 10, 58, 168
    caption = unit_y + unit_h + 26
    back.rect(panel_x(lit) - 6, top - 18, pw + 12, caption - 16 - top + 18, HIGHLIGHT)
    c.say(panel_x(lit) + pw / 2, top - 26, window_label(parts), 13, INK, "bold", SANS, "middle")
    file_label(c, left, 36, parts, 13)
    for k in range(count):
        x, on = panel_x(k), k == lit
        back.rect(x, top, pw, bottom - top, FETCHED if on else PANEL, 6, GOLD if on else LINE, 1.4 if on else 1)
        c.say(x + 10, top + 18, f"tile {tile * k}", 12, weight="bold")
        c.say(x + pw - 10, top + 18, f"{parts['contig']}:{tile * k + 1}-{tile * (k + 1)}", 10, MUTED, anchor="end")
        stretch = (tile * k, tile * (k + 1))
        if stretch in parts["departures"]:
            rows = parts["departures"][stretch]
            if len(rows) != 1:
                sys.exit("figures.py: the example figure expects one departure row in a departures unit")
            name = holder(parts, stretch)
            ux = x + (pw - unit_w) / 2
            departures_box(c, ux, ux + unit_w, unit_y, unit_h, name, on)
            leave, rejoin = leave_and_rejoin(rows[0], parts["spans"])
            mid, y = x + pw / 2, unit_y + 35
            c.line(mid - 30, y + 8, mid + 30, y + 8, HAPLOTYPE_COLOURS[name][2], 1.5, "5 4")
            node_box(c, mid - 56, mid - 30, y, 16, leave, REF_FILL, REF_STROKE)
            node_box(c, mid + 30, mid + 56, y, 16, rejoin, REF_FILL, REF_STROKE)
    c.out.insert(0, "\n".join(back.out))
    c.say(panel_x(lit) + pw / 2, caption, f"fetched to draw {window_label(parts)}", 12, INK, font=SANS, anchor="middle")
    return c.svg(width, caption + 12)


def badge(c, x, y, number):
    c.out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="9" fill="{INK}"/>')
    c.say(x, y + 4, str(number), 11, "white", "bold", SANS, "middle")


def arrow(c, points, colour, width=2):
    """A line through `points`, its head ending at the last."""
    (x0, y0), (x1, y1) = points[-2:]
    head = 4 * width + 1
    length = math.hypot(x1 - x0, y1 - y0)
    ux, uy = (x1 - x0) / length, (y1 - y0) / length
    bx, by, half = x1 - head * ux, y1 - head * uy, head / 2 + 0.5
    d = " L".join(f"{x:.1f},{y:.1f}" for x, y in [*points[:-1], (bx, by)])
    c.out.append(f'<path d="M{d}" fill="none" stroke="{colour}" stroke-width="{width}"/>'
                 f'<path d="M{x1:.1f},{y1:.1f} L{bx - half * uy:.1f},{by + half * ux:.1f} '
                 f'L{bx + half * uy:.1f},{by - half * ux:.1f} z" fill="{colour}"/>')


def curve_arrow(c, p0, p1, p2, p3, colour, width=2):
    """A cubic curve from p0 to p3, its head ending at p3 along p2 to p3."""
    head = 4 * width + 1
    length = math.hypot(p3[0] - p2[0], p3[1] - p2[1])
    ux, uy = (p3[0] - p2[0]) / length, (p3[1] - p2[1]) / length
    bx, by, half = p3[0] - head * ux, p3[1] - head * uy, head / 2 + 0.5
    c.out.append(f'<path d="M{p0[0]:.1f},{p0[1]:.1f} C{p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f} {bx:.1f},{by:.1f}" '
                 f'fill="none" stroke="{colour}" stroke-width="{width}"/>'
                 f'<path d="M{p3[0]:.1f},{p3[1]:.1f} L{bx - half * uy:.1f},{by + half * ux:.1f} '
                 f'L{bx + half * uy:.1f},{by - half * ux:.1f} z" fill="{colour}"/>')


def read_svg(parts):
    """How a viewer finds a region's bytes. The data file as a strip of its
    units in byte order, each as wide as its bytes. 1: the .idx says where
    the table is and points at the table's segment, which opens out below
    as a table of stretch, unit and byte range. 2: the region points into
    the table and lights its rows. 3: the rows point back at their units,
    lit in the strip as one request."""
    c = Canvas()
    width, left, right, strip, h = 900, 40, 860, 96, 40
    x_of = lambda offset: left + (right - left) * offset / parts["bytes"]
    for label, offset, length, entry in parts["units"]:
        x0, x1 = x_of(offset), x_of(offset + length)
        on, table, end = entry in parts["entries"], label == "table", label == "EOF"
        fill = FETCHED if on else PANEL if end else "white"
        c.rect(x0 + 0.5, strip, x1 - x0 - 1, h, fill, 3, GOLD if on else ACCENT if table else LINE, 2 if table else 1.5 if on else 1)
        ink = ACCENT if table else MUTED if label in ("header", "EOF") else INK
        size = 9 if end else 11 if label == "departures" else 12
        c.say((x0 + x1) / 2, strip + 24, label, size, ink, "bold" if on or table else "normal", SANS, "middle")
    file_label(c, left, strip + h + 20, parts, 13)
    lit = [u for u in parts["units"] if u[3] in parts["entries"]]
    lit0, lit1 = x_of(lit[0][1]), x_of(lit[-1][1] + lit[-1][2])
    badge(c, lit0 + 10, strip - 12, 3)
    c.say(lit0 + 26, strip - 8, f"one request: {byte_range(*parts['request'])}", 12, font=SANS)

    t0, t1 = next((x_of(o), x_of(o + n)) for label, o, n, _ in parts["units"] if label == "table")
    sequence = next(f for f in parts["directory"][1:] if f[0] != "#header")
    idx = f"{parts['data']}.idx"
    box_w = max(0.602 * 12 * len(idx), 6.2 * len(sequence[0])) + 40
    box_x = right - box_w
    badge(c, box_x - 16, 35, 1)
    c.rect(box_x, 12, box_w, 46, PANEL, 6, LINE)
    c.say(box_x + 12, 30, idx, 12, weight="bold")
    c.say(box_x + 12, 49, f"{parts['contig']}'s table: {byte_range(int(sequence[1]), int(sequence[2]))}", 12, font=SANS)
    arrow(c, [((t0 + t1) / 2, 58), ((t0 + t1) / 2, strip - 1)], ACCENT)

    cw, top = 0.602 * 12, strip + h + 36
    rows = [(f"{int(e[2]) + 1}-{e[3]}", f"tile {e[5]}" if e[4] == "tile" else e[4], span(int(e[6]), int(e[7])), e)
            for e in sorted(parts["table"], key=lambda e: int(e[6]))]
    widths = [max(len(r[i]) for r in rows) for i in range(3)]
    table_w = 32 + cw * (sum(widths) + 8)
    table_x = right - table_w
    xs = [table_x + 16 + cw * (sum(widths[:i]) + 4 * i) for i in range(3)]
    row_y = lambda k: top + 39 + 17 * k
    for x in (t0, t1):
        c.line(x, strip + h, table_x if x == t0 else right, top, ACCENT, 1, "3 3")
    c.rect(table_x, top, table_w, 39 + 17 * (len(rows) - 1) + 12, "white", 6, ACCENT, 1.5)
    for x, head in zip(xs, (parts["contig"], "unit", "bytes")):
        c.say(x, top + 19, head, 11, MUTED, font=SANS)
    hits = [k for k, r in enumerate(rows) if r[3] in parts["entries"]]
    c.rect(table_x + 2, row_y(hits[0]) - 14, table_w - 4, 17 * len(hits) + 1, HIGHLIGHT)
    for k, r in enumerate(rows):
        for x, cell in zip(xs, r[:3]):
            c.say(x, row_y(k), cell, 12, weight="bold" if k in hits else "normal")

    region = window_label(parts)
    into, back = row_y(hits[-1]) - 4, row_y(hits[0]) - 4
    pill_w = 0.602 * 13 * len(region) + 18
    pill_x = table_x - 86 - pill_w
    c.rect(pill_x, into - 16, pill_w, 32, HIGHLIGHT, 16, GOLD, 1.5)
    c.say(pill_x + pill_w / 2, into + 5, region, 13, weight="bold", anchor="middle")
    badge(c, pill_x - 18, into, 2)
    arrow(c, [(pill_x + pill_w, into), (table_x - 1, into)], ACCENT)
    arrow(c, [(table_x, back), ((lit0 + lit1) / 2, strip + h + 3)], ACCENT)
    return c.svg(width, row_y(len(rows) - 1) + 24)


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


def rows_svg(parts):
    """The window's tile in a frame. On the left, the rows written once:
    the ref row, the nodes row and each route row, drawn as their nodes. On
    the right, a walk row per haplotype with a row in the tile, level with
    the row it points at and joined to it by an arrow, and a dashed row for
    each haplotype with none. Under the frame, the departures unit beside
    the tile, which holds those haplotypes' rows."""
    c, back = Canvas(), Canvas()
    width, left, row_x, row_w, walk_x, walk_w, h = 820, 20, 32, 320, 456, 330, 34
    unit, rows = parts["tile_unit"]
    s, e = WINDOW
    x_of = lambda bp: 130 + 188 * (bp - s) / (e - s)
    routes = decoded_routes(unit, rows)
    written = [r for r in rows if r[3] in ("ref", "nodes", "route")]
    ref_row = next(k for k, r in enumerate(written) if r[3] == "ref")
    route_rows = [k for k, r in enumerate(written) if r[3] == "route"]
    row_y = lambda k: 92 + 40 * k
    file_label(c, left, 22, parts, 13)
    c.say(36, 58, f"tile {unit[5]}", 13, weight="bold")
    c.say(36 + 0.602 * 13 * (len(unit[5]) + 6), 58, f"{parts['contig']}:{int(unit[2]) + 1}-{unit[3]}", 12, MUTED, font=SANS)
    c.say(36, 84, "written once", 12, MUTED, font=SANS)
    c.say(walk_x + 4, 84, "a row per haplotype", 12, MUTED, font=SANS)
    for k, r in enumerate(written):
        y = row_y(k)
        c.rect(row_x, y, row_w, h, "white", 5, LINE)
        c.say(44, y + 22, f"route {route_rows.index(k)}" if k in route_rows else r[3], 13, weight="bold")
        if r[3] == "ref":
            step_boxes(c, x_of, y + 7, tile_reference(rows), parts)
        elif r[3] == "route":
            entry, interior, exit_ = routes[tuple(r)]
            step_boxes(c, x_of, y + 7, [entry, *interior, exit_], parts, own_colours=OWN_NODE)
        else:
            ids = [str(n) for n, _ in deltas(",".join(str(2 * int(t)) for t in r[4].split(",")))[0]]
            x = x_of((s + e) / 2)
            for n, bp in zip(ids, r[5].split(",")):
                w = x_of(s + int(bp)) - x_of(s)
                node_box(c, x - w / 2, x + w / 2, y + 7, 20, n, OWN_NODE[0], OWN_NODE[2])
                c.say(x + w / 2 + 6, y + 21, f"{bp} bp", 12, MUTED, font=SANS)
                x += w + 48
    walks = [r for r in rows if r[3] == "walk"]
    targets = []
    for r in walks:
        taken = [route for route, _ in deltas(r[10])[0]]
        if len(taken) > 1:
            sys.exit("figures.py: the rows figure expects a walk row to take at most one route")
        targets.append((route_rows[taken[0]] if taken else ref_row, r, taken))
    if len({t for t, _, _ in targets}) != len(targets):
        sys.exit("figures.py: the rows figure expects one walk row level with each row it points at")
    for target, r, taken in targets:
        y, name = row_y(target), r[4].rsplit("#", 1)[0]
        c.rect(walk_x, y, walk_w, h, "white", 5, LINE)
        c.say(walk_x + 12, y + 22, "walk", 13, weight="bold")
        c.say(walk_x + 60, y + 22, name, 13, HAPLOTYPE_COLOURS[name][2], "bold")
        if taken:
            c.say(walk_x + 178, y + 22, f"route {taken[0]}", 13, weight="bold")
        else:
            c.say(walk_x + 178, y + 22, "follows ref", 12, MUTED, font=SANS)
        arrow(c, [(walk_x - 4, y + h / 2), (row_x + row_w + 4, y + h / 2)], ACCENT, 1.6)
    with_rows = {r[4].rsplit("#", 1)[0] for r in walks}
    missing = [name for name, _ in parts["haplotypes"] if name not in with_rows]
    y = row_y(len(written))
    for name in missing:
        c.rect(walk_x, y, walk_w, 24, "none", 5, LINE, dashed=True)
        c.say(walk_x + 12, y + 16, name, 12, HAPLOTYPE_COLOURS[name][2], "bold")
        c.say(walk_x + 12 + 0.602 * 12 * (len(name) + 2), y + 16, f"no node in tile {unit[5]}: see departures", 12, MUTED, font=SANS)
        y += 30
    frame_bottom = y + 6
    back.rect(left, 34, width - 2 * left, frame_bottom - 34, PANEL, 8, LINE)
    c.out.insert(0, "\n".join(back.out))
    stretch = (int(unit[2]), int(unit[3]))
    held = stretch in parts["holders"]
    if held:
        departures_box(c, walk_x, walk_x + 120, frame_bottom + 8, 34, holder(parts, stretch), False)
    return c.svg(width, frame_bottom + (52 if held else 10))


def tile_units(c, x_of, y, h, parts):
    """The tiles and departures units side by side under their stretch of
    the reference, the window's lit. Returns the centre of each departures
    unit by stretch."""
    centres = {}
    for start, end in sorted({(int(e[2]), int(e[3])) for e in parts["table"]}):
        units = [e for e in parts["table"] if (int(e[2]), int(e[3])) == (start, end)]
        share = (x_of(end) - x_of(start)) / len(units)
        for k, e in enumerate(units):
            x0, x1, on = x_of(start) + share * k + 2, x_of(start) + share * (k + 1) - 2, e in parts["entries"]
            if e[4] == "departures":
                departures_box(c, x0, x1, y, h, holder(parts, (start, end)), on)
                centres[(start, end)] = (x0 + x1) / 2
            else:
                c.rect(x0, y, x1 - x0, h, FETCHED if on else "white", 3, GOLD if on else LINE)
                c.say((x0 + x1) / 2, y + 20, f"tile {e[5]}", 10.5, INK if on else MUTED, "bold" if on else "normal", anchor="middle")
    return centres


def departure_text(row, colour):
    """A departure row's fields two spaces apart, those a reader needs in
    ink, its path in its haplotype's colour and the rest muted."""
    needed = (1, 2, 3, 8, 11)
    return "  ".join(f'<tspan fill="{colour if i == 4 else INK if i in needed else MUTED}" '
                     f'font-weight="{"bold" if i == 4 or i in needed else "normal"}">{html.escape(f)}</tspan>'
                     for i, f in enumerate(row))


def departure_svg(parts):
    """A haplotype that crosses the window with no row in its tile. Top:
    the reference's nodes, its lane with a dot where it leaves and where it
    rejoins, its departure row as a bar at the row's stretch, from the
    start of the node it leaves to the end of the node it rejoins, and the
    file's units under their tiles with a line from the bar into each
    departures unit that holds a copy. Bottom: the window drawn from its
    tile's rows without the departure row and with it."""
    c = Canvas()
    width, left, x0, x1 = 900, 24, 160, 790
    x_of = lambda bp: x0 + (x1 - x0) * bp / parts["length"]
    row = parts["departures_unit"][1][0]
    name = row[4].rsplit("#", 1)[0]
    pale, _, ink = HAPLOTYPE_COLOURS[name]
    start, end, leave, rejoin = int(row[1]), int(row[2]), int(row[8]), int(row[11])
    ends = leave_and_rejoin(row, parts["spans"])
    unit_y, unit_h = 140, 34
    s, e = WINDOW
    c.rect(x_of(s), 4, x_of(e) - x_of(s), unit_y + unit_h + 2 - 4, HIGHLIGHT)
    c.say((x_of(s) + x_of(e)) / 2, 16, window_label(parts), 11, INK, "bold", SANS, "middle")
    marked = {start, end, leave, rejoin}
    for bp in sorted(set(range(0, parts["length"] + 1, parts["tile"])) | marked):
        c.say(x_of(bp), 32, str(bp), 10, ink if bp in marked else MUTED, "bold" if bp in marked else "normal", anchor="middle")
    c.say(left, 51, f"{REF}#0", 11.5, REF_STROKE, "bold")
    for n, (a, b) in parts["spans"].items():
        node_box(c, x_of(a), x_of(b), 38, 18, n, REF_FILL, REF_STROKE)
        if n in ends:
            c.rect(x_of(a) + 1.5, 38, x_of(b) - x_of(a) - 3, 18, "none", 4, ink, 2)
    dips = next(d for h, d in parts["haplotypes"] if h == name)
    c.say(left, 80, name, 11.5, ink, "bold")
    hug(c, x_of, 76, HAPLOTYPE_COLOURS[name], dips, 30, parts)
    for bp in (leave, rejoin):
        c.out.append(f'<circle cx="{x_of(bp):.1f}" cy="76" r="4" fill="{ink}"/>')
    a, b, bar = x_of(start), x_of(end), 94
    for x in (a, b):
        c.line(x, 56, x, bar, ink, 1, "2 2")
    c.rect(a, bar, b - a, 22, pale, 3, ink, 1.5)
    size = min(10, (b - a - 12) / (0.602 * (sum(len(f) + 2 for f in row) - 2)))
    c.say((a + b) / 2, bar + 15, departure_text(row, ink), round(size, 1), MUTED, anchor="middle")
    centres = tile_units(c, x_of, unit_y, unit_h, parts)
    for stretch, ux in centres.items():
        if row in parts["departures"][stretch]:
            c.line(min(max(ux, a + 8), b - 8), bar + 22, ux, unit_y, ink, 1.5)
    file_label(c, x0, unit_y + unit_h + 18, parts)

    pw, top = 270, unit_y + unit_h + 64
    walked = {r[4].rsplit("#", 1)[0] for r in parts["tile_unit"][1] if r[3] == "walk"}
    shown = lane_order([(h, d) for h, d in parts["haplotypes"] if h in walked or h == name])
    lit_x = (centres[(s, e)], unit_y + unit_h)
    inside = {"length": e - s, "lengths": parts["lengths"]}
    lane_ys = [top + 52 + 14 * k for k in range(len(shown))]
    dips_in = lambda dips: [(l - s, r - s, own) for l, r, own in dips if s <= l and r <= e]
    bottom = max(y + (27 if dips_down(d) else 4) for y, (_, d) in zip(lane_ys, shown)) + 8
    for k, (px, heading) in enumerate(((x0, "without the departure row"), (x1 + 20 - pw, "with the departure row"))):
        xw = lambda bp: px + 2 + (pw - 4) * bp / (e - s)
        c.say(px + pw / 2, top - 8, heading, 13, INK, "bold", SANS, "middle")
        c.rect(px, top, pw, bottom - top, HIGHLIGHT)
        c.say(px + 3, top + 12, str(s), 10, MUTED)
        c.say(px + pw - 3, top + 12, str(e), 10, MUTED, anchor="end")
        c.say(px + pw / 2, top + 13, window_label(parts), 11, INK, "bold", SANS, "middle")
        for n, (a0, b0) in parts["spans"].items():
            if s <= a0 < e:
                node_box(c, xw(a0 - s), xw(b0 - s), top + 20, 18, n, REF_FILL, REF_STROKE)
        if k == 0:
            c.say(left, top + 33, f"{REF}#0", 11.5, REF_STROKE, "bold")
        for y, (h, dips) in zip(lane_ys, shown):
            colours = HAPLOTYPE_COLOURS[h]
            if k == 0:
                c.say(left, y + 4, h, 11.5, colours[2], "bold")
            if h != name:
                hug(c, xw, y, colours, dips_in(dips), 18, inside)
            elif k == 0:
                c.say(px + pw / 2, y + 4, f"no row in tile {s}", 11, MUTED, font=SANS, anchor="middle")
            else:
                note = 0.55 * 10 * len(f"from {leave}")
                c.say(px + 5, y + 3.5, f"from {leave}", 10, MUTED, font=SANS)
                c.say(px + pw - 5, y + 3.5, f"to {rejoin}", 10, MUTED, font=SANS, anchor="end")
                c.line(px + 11 + note, y, px + pw - 11 - 0.55 * 10 * len(f"to {rejoin}"), y, ink, 1.5, "5 4")
                arrow(c, [lit_x, (lit_x[0], y), (px - 2, y)], ACCENT, 1.5)
    return c.svg(width, bottom + 8)


TILE = "walks-tile"


def tile_parts(lines, gfa, prefix):
    """What the README figure draws: the reference's nodes and the window's
    tile."""
    lengths, _, paths, contigs = read_gfa(gfa)
    ref = next(name for name in paths if name.startswith(f"{REF}#"))
    units = [u[4] for u, _ in units_of(lines)]
    if units != ["tile"] * (len(units) - 1) + ["table"]:
        sys.exit(f"figures.py: the README figure expects tiles and a table, got {units}")
    window_unit, window_rows = next((u, rows) for u, rows in units_of(lines) if u[4] == "tile" and int(u[2]) == WINDOW[0])
    return {
        "data": f"{prefix}.{REF}.walks.gz",
        "contig": contigs[ref][0],
        "spans": node_spans([str(n) for n in paths[ref]], lengths),
        "lengths": lengths,
        "window_unit": window_unit,
        "window_rows": window_rows,
    }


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
        "walks-why": why_svg(readme),
        EXAMPLE: example_svg(parts),
        "walks-rows": rows_svg(parts),
        "walks-read": read_svg(parts),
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
