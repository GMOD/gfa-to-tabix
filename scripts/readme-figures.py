#!/usr/bin/env python3
"""readme-figures.py: draws the README's pictures, docs/hero.svg and docs/figures/rhd-*.svg.

They tell the start of the film in scripts/film in the same colors: position on the reference is the
rainbow, a skip is red and a gene is gold. The places and sizes at RHD are the ones the film traced from
the hosted human walk file (scripts/film/trace-file.mjs, trace-drawing.mjs). hero.svg is a schematic.

docs/figures/rhd-jbrowse.png is a picture of https://jbrowse.org/code/jb2/main/ with the config
https://jbrowse.org/pangenome/hprc-grch38/config.json, its track hprc_minigraph_segments 480 px tall at
chr1:25,255,001-25,345,000, 900 px wide at 2 pixels to one, with the key closed and the app's bar cut off.
"""
import colorsys
import math
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
INK, SOFT, RED, GENE, HAIR, GROUND = "#1f2328", "#59636e", "#c8232c", "#8a5d00", "#d5dbe2", "#f4f6f8"

VIEW = (25_231_360, 25_362_432)  # the two tiles that RHD is in
CUT = 25_296_896
SKIP = (25_265_418, 25_335_744)  # 86 of 463 haplotypes
RAMP = (25_161_000, 25_439_000)
RHD = [(25272508, 25272695), (25284572, 25284759), (25290640, 25290791), (25300945, 25301093), (25301519, 25301686),
       (25303321, 25303459), (25306595, 25306729), (25316999, 25317079), (25321888, 25321962), (25328897, 25330445)]
EXTRA = [25_271_765, 25_322_566, 25_329_375]  # where some haplotypes have 650 bp or more of their own
PEOPLE = [("HG00097", (False, False)), ("HG00099", (True, False)), ("HG00126", (True, True))]  # who skips RHD
FILE_BYTES, TILES_AT, TILES_BYTES = 1_581_612_664, 12_648_450, 51_453


def rainbow(f):
    r, g, b = colorsys.hls_to_rgb(max(0, min(1, f)) * 300 / 360, 0.47, 0.78)
    return f"#{round(r * 255):02x}{round(g * 255):02x}{round(b * 255):02x}"


class Picture:
    def __init__(self, title, height, width=900):
        self.n = 0
        self.out = [
            f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" '
            "font-family=\"-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif\">",
            f"<title>{title}</title>",
            f'<rect width="{width}" height="{height}" rx="12" fill="#ffffff"/>',
        ]

    def add(self, s):
        self.out.append(s)

    def text(self, x, y, s, size=16, color=SOFT, weight=400, anchor="middle"):
        self.add(f'<text x="{x:.1f}" y="{y:.1f}" font-size="{size}" fill="{color}" font-weight="{weight}" text-anchor="{anchor}">{s}</text>')

    def box(self, x, y, w, h, r=4, fill="#fff", stroke=None, width=1.5):
        line = f' stroke="{stroke}" stroke-width="{width}"' if stroke else ""
        self.add(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="{fill}"{line}/>')

    def path(self, d, color, width=4):
        self.add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round"/>')

    def ribbon(self, p, q, y, h, f0, f1, r=4):
        """a stretch of the reference from pixel p to q, from f0 to f1 of the rainbow"""
        self.n += 1
        stops = "".join(f'<stop offset="{i / 8:.3f}" stop-color="{rainbow(f0 + (f1 - f0) * i / 8)}"/>' for i in range(9))
        self.add(f'<linearGradient id="g{self.n}">{stops}</linearGradient>')
        self.box(p, y - h / 2, q - p, h, r, f"url(#g{self.n})")

    def arc(self, a, b, y, height, color=RED, width=4):
        points = [(a + (b - a) * i / 40, y - height * math.sin(math.pi * i / 40) ** 0.72) for i in range(41)]
        self.path("M" + " L".join(f"{x:.1f},{v:.1f}" for x, v in points), color, width)

    def window(self, x, y, w, h):
        self.box(x, y, w, h, 10, "#fff", "#9aa5b1", 2)
        self.add(f'<path d="M{x},{y + 24} V{y + 10} a10,10 0 0 1 10,-10 H{x + w - 10} a10,10 0 0 1 10,10 V{y + 24} Z" fill="#dfe5eb" stroke="#9aa5b1" stroke-width="2"/>')
        for i in range(3):
            self.add(f'<circle cx="{x + 16 + i * 14}" cy="{y + 12}" r="4" fill="#9aa5b1"/>')

    def save(self, name):
        (DOCS / name).write_text("\n".join([*self.out, "</svg>"]) + "\n")
        print(name)


def tone(bp):
    return (bp - RAMP[0]) / (RAMP[1] - RAMP[0])


def scale(view, left, right):
    return lambda bp: left + (bp - view[0]) / (view[1] - view[0]) * (right - left)


def gene(c, x, y):
    c.path(f"M{x(RHD[0][0]):.1f},{y} H{x(RHD[-1][1]):.1f}", "#c98a06", 2.5)
    for s, e in RHD:
        c.box(x(s) - 1, y - 7, max(4, x(e) - x(s)), 14, 1, "#c98a06")
    c.text(x(RHD[0][0]) - 8, y + 6, "RHD", 16, GENE, 700, "end")


def hero():
    c = Picture("gfa-to-tabix stores a pangenome graph in order along the genome", 430)
    c.text(450, 50, "gfa-to-tabix stores a pangenome graph in order along the genome", 21, INK, 600)
    n, left, w, gap, top, h = 6, 92, 118, 10, 88, 128
    lit = (2, 3)
    x = lambda f: left + f * n * (w + gap)  # noqa: E731  the whole genome is 0 to 1
    line = top + h - 34
    a, b = left + lit[0] * (w + gap), left + (lit[1] + 1) * (w + gap) - gap
    win = (262, 288, 420, 124)
    c.add(f'<path d="M{a},{top + h} L{win[0]},{win[1] + 12} H{win[0] + win[2]} L{b},{top + h} Z" fill="#fff1d6"/>')
    for i in range(n):
        p = left + i * (w + gap)
        c.box(p, top, w, h, 8, "#fff1d6" if i in lit else GROUND, "#9a6700" if i in lit else HAIR, 2 if i in lit else 1.5)
    bumps = [0.05, 0.105, 0.215, 0.29, 0.385, 0.605, 0.71, 0.775, 0.90, 0.955]
    skip = (0.425, 0.575)
    for i in range(n):
        c.ribbon(left + i * (w + gap) + 1, left + i * (w + gap) + w - 1, line, 18, i / n, (i + 1) / n, 0)
    for f in bumps:
        c.arc(x(f) - 11, x(f) + 11, line - 9, 24, rainbow(f), 4)
    c.arc(x(skip[0]), x(skip[1]), line - 9, 62)
    c.text(80, line + 6, "graph", 16, anchor="end")
    # the two parts, joined again in the browser
    c.window(*win)
    y = win[1] + win[3] - 26
    f0, f1 = lit[0] / n, (lit[1] + 1) / n
    inside = scale((f0, f1), win[0] + 2, win[0] + win[2] - 2)
    c.ribbon(win[0] + 2, win[0] + win[2] - 2, y, 20, f0, f1, 0)
    for f in bumps:
        if f0 < f < f1:
            c.arc(inside(f) - 14, inside(f) + 14, y - 10, 28, rainbow(f), 5)
    c.arc(inside(skip[0]), inside(skip[1]), y - 10, 54, RED, 5)
    c.text(win[0] - 14, win[1] + 72, "browser", 16, anchor="end")
    c.text(win[0] + win[2] + 16, win[1] + 62, "loads only the part", 16, "#9a6700", 600, "start")
    c.text(win[0] + win[2] + 16, win[1] + 83, "on the screen", 16, "#9a6700", 600, "start")
    c.save("hero.svg")


def person(c, x, y):
    c.add(f'<circle cx="{x}" cy="{y - 8}" r="7" fill="#6d8197"/><path d="M{x - 12},{y + 13} a12,12 0 0 1 24,0 Z" fill="#6d8197"/>')


def rhd_graph():
    c = Picture("Six chromosomes at RHD, and the graph of them: three of the six skip RHD", 330)
    view = (25_255_000, 25_345_000)
    c.text(238, 40, "6 chromosomes", 18, INK, 600)
    c.text(672, 40, "1 graph", 18, INK, 600)
    x = scale(view, 100, 376)
    for i, (name, skips) in enumerate(PEOPLE):
        top = 82 + i * 80
        person(c, 56, top + 8)
        c.text(56, top + 39, name, 13)
        for k, skipped in enumerate(skips):
            y = top + k * 26
            for s, e in [(view[0], SKIP[0]), (SKIP[1], view[1])] if skipped else [view]:
                c.ribbon(x(s), x(e), y, 16, tone(s), tone(e), 4)
    c.path("M408,170 H444 M434,160 L444,170 L434,180", "#8c959f", 4)
    x = scale(view, 480, 864)
    y, h = 196, 72
    for i, (s, e) in enumerate([(view[0], SKIP[0]), SKIP, (SKIP[1], view[1])]):
        c.ribbon(x(s) + (3 if i else 0), x(e) - (3 if i < 2 else 0), y, h, tone(s), tone(e), 8)
    flat = [False, *[s for _, k in PEOPLE for s in k]][1:]
    for i in range(flat.count(False)):
        c.path(f"M{x(view[0]) + 3},{y + 6 + i * 11} H{x(view[1]) - 3}", "#fff", 4)
    for i in range(flat.count(True)):
        v, inset = y - 27 + i * 11, 16 - i * 6  # the top one turns up first, so none cross
        a, b = x(SKIP[0]) - 3 - inset, x(SKIP[1]) + 3 + inset
        c.path(f"M{x(view[0]) + 3},{v} H{a} V{y - h / 2}", "#fff", 4)
        c.path(f"M{x(view[1]) - 3},{v} H{b} V{y - h / 2}", "#fff", 4)
        c.arc(a, b, y - h / 2, 76 - i * 11)
    c.text((x(SKIP[0]) + x(SKIP[1])) / 2, 130, "3 of 6 skip RHD", 17, RED, 700)
    gene(c, x, y + h / 2 + 28)
    c.save("figures/rhd-graph.svg")


def two_tiles(c, x, y, half, skip_height, ribbon=24, loop=9):
    """the graph at RHD as the two tiles have it, half of the gap between them to each side of the cut"""
    for s, e, side in [(VIEW[0], CUT, -1), (CUT, VIEW[1], 1)]:
        c.ribbon(x(s) + side * half, x(e) + side * half, y, ribbon, tone(s), tone(e), 0)
    move = lambda bp: x(bp) + (half if bp > CUT else -half)  # noqa: E731
    for bp in EXTRA:
        c.arc(move(bp) - loop, move(bp) + loop, y - ribbon / 2, loop * 2.6, rainbow(tone(bp)), 4)
    c.arc(move(SKIP[0]), move(SKIP[1]), y - ribbon / 2, skip_height, RED, 5)
    return move


def rhd_tiles():
    c = Picture("The graph at RHD, cut into two tiles, each with a note of the skip that crosses the cut", 310)
    x = scale(VIEW, 60, 840)
    half = 10
    for i, (s, e, side) in enumerate([(VIEW[0], CUT, -1), (CUT, VIEW[1], 1)]):
        c.box(x(s) + side * half, 20, x(e) - x(s), 270, 10, GROUND, HAIR)
        mid = (x(s) + x(e)) / 2 + side * half
        edge = x(VIEW[i]) + side * (half - 18)
        c.text(edge, 50, f"tile {i + 1}", 18, INK, 600, "end" if i else "start")
        c.box(mid - 88, 238, 176, 34, 6, "#fff", RED, 2)
        c.text(mid, 260, "note: skip over RHD", 16, RED, 600)
    y = 172
    move = two_tiles(c, x, y, half, 104)
    # the gene stands across the cut as well
    gene(c, move, y + 34)
    c.save("figures/rhd-tiles.svg")


def rhd_fetch():
    c = Picture("A browser loads the two tiles of RHD, 51 KB, from a file of 1.6 GB", 320)
    left, right, top, h = 60, 840, 52, 34
    at = left + (TILES_AT + TILES_BYTES / 2) / FILE_BYTES * (right - left)
    win = (240, 130, 420, 168)
    c.add(f'<path d="M{at - 2:.1f},{top + h} L{win[0]},{win[1] + 12} H{win[0] + win[2]} L{at + 2:.1f},{top + h} Z" fill="#fff1d6"/>')
    c.box(left, top, right - left, h, 5, "#dfe5eb")
    c.box(at - 2, top - 5, 4, h + 10, 1, "#9a6700")
    c.text(right, top - 14, "the file: 1.6 GB", 18, INK, 600, "end")
    c.window(*win)
    x = scale(VIEW, win[0] + 2, win[0] + win[2] - 2)
    y = win[1] + win[3] - 50
    two_tiles(c, x, y, 0, 74, 20, 6)
    gene(c, x, y + 28)
    c.text(win[0] + win[2] + 18, win[1] + 82, "tiles 1 and 2:", 18, "#9a6700", 600, "start")
    c.text(win[0] + win[2] + 18, win[1] + 106, "51 KB", 18, "#9a6700", 600, "start")
    c.save("figures/rhd-fetch.svg")


if __name__ == "__main__":
    hero()
    rhd_graph()
    rhd_tiles()
    rhd_fetch()
