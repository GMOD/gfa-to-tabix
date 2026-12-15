"""Holds each page row's name to the raw vg deconstruct VCF.

Usage: python3 -I namecheck.py VCF ROWS.json LENS.tsv OUT.json [PLANT]

A row qualifies when its name is made only of sized changes, every member's
own changes from the window's top-level (LV=0) records lying wholly inside it
are exactly the name's, at the page's floor, and no other haplotype's are.
A haplotype's changes come from its GT allele's AT at each such record: its
anchors are the longest run of the record's REF nodes it visits forward, each
stretch between two anchors a departure, joined as the page joins them
(pangenomeWalkForms.ts joinedRuns) and written as the page writes them
(twoFigures, sidedName). Node lengths come from the walk file and are held to
every allele's length in the VCF.

'.' is unknown: a haplotype whose called records give changes that are all in
the name, with '.' at a record that could hold one of the floor or more, could
be the name or not, and the row does not qualify.

PLANT, to prove the check fails when broken:
  size:ROW         the row's first size written one step larger
  swap:ROW         the row's first member traded with the first haplotype of
                   the next row
  gt:ROW           the row's first member's allele set to 0 at the record
                   holding the row's first change
  dot:ROW          the same allele set to '.'
"""

import json
import re
import subprocess
import sys
from collections import Counter

STEP = re.compile(r"([<>])(\d+)")
STRUCTURAL = 50
SIZE = r"~?\d+(?:\.\d+)? (?:bp|kb|Mb)"
TOKEN = re.compile(rf"^({SIZE}) (insertion|deletion|inversion)$|^({SIZE}) replaced by ({SIZE})$")


def two_figures(n):
    step = 10 ** max(len(str(n)) - 2, 0)
    r = (n + step // 2) // step * step
    if r >= 1_000_000:
        return f"{r / 1e6:g} Mb"
    if r >= 1000:
        return f"{r / 1000:g} kb"
    return f"~{r} bp" if r >= 100 else f"{r} bp"


def sided_name(ref, alt):
    return (
        f"{two_figures(alt)} insertion" if ref == 0
        else f"{two_figures(ref)} deletion" if alt == 0
        else f"{two_figures(ref)} replaced by {two_figures(alt)}"
    )


def steps(at):
    return [int(n) if d == ">" else -int(n) for d, n in STEP.findall(at)]


def anchors_of(where, path):
    hits = [(where[s], j) for j, s in enumerate(path) if s in where]
    tails, tail_at, back = [], [], [None] * len(hits)
    for h, (i, _) in enumerate(hits):
        lo, hi = 0, len(tails)
        while lo < hi:
            mid = (lo + hi) // 2
            if tails[mid] < i:
                lo = mid + 1
            else:
                hi = mid
        back[h] = tail_at[lo - 1] if lo else None
        if lo == len(tails):
            tails.append(i)
            tail_at.append(h)
        else:
            tails[lo] = i
            tail_at[lo] = h
    out = []
    h = tail_at[-1] if tail_at else None
    while h is not None:
        out.append(hits[h])
        h = back[h]
    return out[::-1]


def read_vcf(path, chrom, start, end):
    header = subprocess.run(["tabix", "-H", path], capture_output=True, text=True, check=True).stdout
    samples = header.rstrip("\n").split("\n")[-1].split("\t")[9:]
    body = subprocess.run(
        ["tabix", path, f"{chrom}:{start + 1}-{end}"], capture_output=True, text=True, check=True
    ).stdout
    records = []
    for line in body.splitlines():
        cols = line.split("\t")
        info = dict(kv.split("=", 1) if "=" in kv else (kv, True) for kv in cols[7].split(";"))
        if int(info.get("LV", 0)) != 0:
            continue
        alleles = [cols[3]] + cols[4].split(",")
        lens = [len(a) for a in alleles]
        pad = int(len(set(lens)) > 1)
        pos = int(cols[1])
        records.append(
            {
                "pos": pos,
                "id": cols[2],
                "refStart": pos - 1 + pad,
                "refEnd": pos - 1 + lens[0],
                "lens": [n - pad for n in lens],
                "pad": pad,
                "at": [steps(a) for a in info["AT"].split(",")],
                "inside": pos - 1 >= start and pos - 1 + lens[0] <= end,
                "gt": cols[9:],
            }
        )
    return samples, records


def departures(rec, a, L):
    ref, path = rec["at"][0], rec["at"][a]
    where = {s: i for i, s in enumerate(ref)}
    starts = [rec["pos"] - 1 + rec["pad"] - L[ref[0]]]
    for k in range(1, len(ref)):
        starts.append(starts[-1] + L[ref[k - 1]])
    anc = anchors_of(where, path)
    if not anc or anc[0] != (0, 0) or anc[-1] != (len(ref) - 1, len(path) - 1):
        return None
    out = []
    for (i, ja), (j, jb) in zip(anc, anc[1:]):
        if j == i + 1 and jb == ja + 1:
            continue
        sub = path[ja + 1 : jb]
        rs, re_ = starts[i] + L[ref[i]], starts[j]
        alt = sum(L[abs(s)] for s in sub)
        inv = sum(L[-s] for s in sub if -s in where)
        rep = sum(L[s] for s in sub if s in where)
        if alt != re_ - rs or inv or rep:
            out.append({"refStart": rs, "refEnd": re_, "alt": alt, "inv": inv, "rep": rep, "rec": rec["id"]})
    return out


def join_run(deps):
    runs = []
    for d in deps:
        last = runs[-1] if runs else None
        if last and d["refStart"] - last["refEnd"] < STRUCTURAL:
            last["parts"].append(d)
            last["refEnd"] = max(last["refEnd"], d["refEnd"])
            last["delta"] += d["alt"] - (d["refEnd"] - d["refStart"])
            last["inv"] += d["inv"]
        else:
            runs.append({"parts": [d], "refStart": d["refStart"], "refEnd": d["refEnd"],
                         "delta": d["alt"] - (d["refEnd"] - d["refStart"]), "inv": d["inv"]})
    return runs


def small(d):
    return d["refEnd"] - d["refStart"] < STRUCTURAL and d["alt"] < STRUCTURAL


def changes(deps, floor):
    deps = sorted(deps, key=lambda d: (d["refStart"], d["refEnd"]))
    runs = sorted(
        join_run([d for d in deps if small(d)]) + join_run([d for d in deps if not small(d)]),
        key=lambda r: (r["refStart"], r["refEnd"]),
    )
    out = []
    for r in runs:
        ref = sum(p["refEnd"] - p["refStart"] for p in r["parts"])
        alt = sum(p["alt"] for p in r["parts"])
        if max(ref, alt) < floor:
            continue
        inverted = abs(r["delta"]) < floor and r["inv"] >= floor
        out.append({
            "name": f"{two_figures(r['refEnd'] - r['refStart'])} inversion" if inverted else sided_name(ref, alt),
            "refStart": r["refStart"], "refEnd": r["refEnd"], "ref": ref, "alt": alt,
            "records": sorted({p["rec"] for p in r["parts"]}),
        })
    return out


def tokens_of(name, reference):
    if reference:
        return [], None
    parts = name.split(", ")
    why = (
        "range" if re.search(r"\d(?: (?:bp|kb|Mb))?–~?\d", name)
        else "and N more" if "more change" in name
        else "no call" if "no call" in name
        else "at a place" if re.search(r" at \d", name)
        else "edge of window" if "this window" in name
        else None
    )
    if why is None and not all(TOKEN.match(p) for p in parts):
        why = "known-allele name"
    return parts, why


def bump(size):
    num, unit = size.lstrip("~").split()
    step = 10 ** (len(num.replace(".", "").lstrip("0")) - 2) if "." not in num else 0.1
    return f"{float(num) + (step if step else 1):g} {unit}"


def main(vcf, rows_path, lens_path, out_path, plant=None):
    page = json.load(open(rows_path))
    region = page["region"]
    start, end, floor = region["start"], region["end"], page["floorBp"]
    L = {}
    for line in open(lens_path):
        a, b = line.split()
        L[int(a)] = int(b)
    samples, records = read_vcf(vcf, region["chrom"], start, end)
    excluded = set(page["excluded"])
    rows = page["rows"]

    unreadable = []
    for rec in records:
        missing = sorted({abs(s) for p in rec["at"] for s in p if abs(s) not in L})
        wrong = [] if missing else [
            a for a, p in enumerate(rec["at"]) if sum(L[abs(s)] for s in p[1:-1]) != rec["lens"][a]
        ]
        rec["readable"] = not missing and not wrong
        if not rec["readable"]:
            unreadable.append({"id": rec["id"], "pos": rec["pos"], "inside": rec["inside"],
                               "missingNodes": len(missing), "allelesOff": wrong})
    inside = [r for r in records if r["inside"]]
    crossing = [r for r in records if not r["inside"]]

    def could_hold(rec):
        return max(rec["lens"]) >= floor or not rec["readable"]

    allele = {}
    for si, s in enumerate(samples):
        if s in excluded:
            continue
        for k in (0, 1):
            allele[f"{s}#{k + 1}"] = {}
    for rec in records:
        for si, s in enumerate(samples):
            if s in excluded:
                continue
            parts = re.split(r"[|/]", rec["gt"][si])
            for k in (0, 1):
                allele[f"{s}#{k + 1}"][rec["id"]] = parts[k] if k < len(parts) else "-"
    haploid = {h for h, v in allele.items() if v and all(x == "-" for x in v.values())}
    for h in haploid:
        del allele[h]

    if plant:
        kind, ri = plant.split(":")
        row = rows[int(ri)]
        if kind == "size":
            name = row["name"]
            first = re.search(SIZE, name).group(0)
            row["name"] = name.replace(first, bump(first), 1)
        elif kind == "swap":
            other = rows[int(ri) + 1]
            a, b = row["members"][0], other["members"][0]
            row["members"][0], other["members"][0] = b, a
        elif kind in ("gt", "dot"):
            m = row["marks"][0]
            rec = next(r for r in inside if r["refStart"] <= m["refStart"] and m["refEnd"] <= r["refEnd"])
            allele[row["members"][0]][rec["id"]] = "0" if kind == "gt" else "."
        page["plant"] = plant

    cache = {}
    for rec in inside + crossing:
        cache[rec["id"]] = {}

    def deps_at(rec, a):
        if a not in cache[rec["id"]]:
            cache[rec["id"]][a] = departures(rec, a, L) if rec["readable"] else None
        return cache[rec["id"]][a]

    per = {}
    for h, al in allele.items():
        deps, dots, edge_deps, odd = [], [], [], []
        for rec in inside:
            a = al.get(rec["id"], ".")
            if a in (".", "-") or not rec["readable"]:
                if could_hold(rec):
                    dots.append(rec["id"])
                continue
            d = deps_at(rec, int(a))
            if d is None:
                odd.append(rec["id"])
                dots.append(rec["id"])
                continue
            deps += d
        across = []
        for rec in crossing:
            a = al.get(rec["id"], ".")
            if a not in (".", "-") and rec["readable"]:
                edge_deps += deps_at(rec, int(a)) or []
            if could_hold(rec) and a != "0":
                across.append(rec["id"])
        known = changes(deps, floor)
        per[h] = {
            "changes": known,
            "names": sorted(c["name"] for c in known),
            "dots": dots,
            "anchorless": odd,
            "across": across,
            "withEdge": sorted(c["name"] for c in changes(deps + edge_deps, floor)
                               if c["refEnd"] > start and c["refStart"] < end),
        }

    def within(names, want):
        need = Counter(want)
        need.subtract(Counter(names))
        return all(v >= 0 for v in need.values())

    def verdict(h, want, deciding=None):
        v = per.get(h)
        if v is None:
            return "absent"
        if not within(v["names"], want):
            return "differs"
        if v["across"]:
            return "crossing"
        if v["names"] == want:
            return "unknown" if v["dots"] else "same"
        if deciding is None or set(v["dots"]) & deciding:
            return "unknown" if v["dots"] else "differs"
        return "differs"

    owned = {}
    for o in page.get("owned") or []:
        owned.setdefault(o["haplotype"], []).append(o)
    row_of = {h: r["name"] for r in rows for h in r["members"]}
    past = set(page.get("pastEdge") or [])
    omitted = set(page.get("omitted") or [])

    def page_view(h):
        return {
            "row": row_of.get(h),
            "own": sorted(sided_name(o["refLength"], o["altLength"]) if "refLength" in o else str(o) for o in owned.get(h, [])),
            "notReadWhole": h in past,
            "unplaced": h in omitted,
        }

    def mark_name(m):
        return (f"{two_figures(m['refEnd'] - m['refStart'])} inversion" if m["kind"] == "inversion"
                else sided_name(m["refLength"], m["altLength"]))

    def deciding_records(marks):
        spans = [(m["refStart"], m["refEnd"]) for m in marks if m.get("kind") != "uncalled"]
        return None if not spans else {
            rec["id"] for rec in inside
            if any(rec["refStart"] - 1 <= b and a <= rec["refEnd"] + 1 for a, b in spans)
        }

    def held(want, members, marks):
        deciding = deciding_records(marks)
        mv = {h: verdict(h, want) for h in members}
        others = {h: verdict(h, want, deciding) for h in per if h not in members}
        return mv, others

    def bad_detail(h, x):
        v = per.get(h)
        return {
            "verdict": x,
            "vcf": v["names"] if v else None,
            "withEdge": v["withEdge"] if v else None,
            "dots": v["dots"] if v else None,
            "sizes": [[c["ref"], c["alt"], c["refStart"], c["refEnd"], c["records"]] for c in v["changes"]] if v else None,
            "page": page_view(h),
        }

    results = []
    lead = next((i for i, r in enumerate(rows) if not r["reference"]), None)
    for i, r in enumerate(rows):
        parts, why = tokens_of(r["name"], r["reference"])
        members = set(r["members"])
        want = sorted(parts) if not why else sorted(mark_name(m) for m in r["marks"] if m.get("kind") != "uncalled")
        mv, others = held(want, members, r["marks"])
        spans = sorted({rid for h in r["members"] if h in per for c in per[h]["changes"] if len(c["records"]) > 1 for rid in c["records"]})
        bad = {h: x for h, x in mv.items() if x != "same"}
        carriers = sorted(h for h, x in others.items() if x == "same")
        spots = [(m["refStart"], m["refEnd"]) for m in r["marks"] if m.get("kind") != "uncalled"]
        elsewhere = sorted(
            h for h in carriers
            if not all(any(abs(c["refStart"] - a) <= 500 and abs(c["refEnd"] - b) <= 500 for a, b in spots) for c in per[h]["changes"])
        )
        maybe = sorted(h for h, x in others.items() if x == "unknown")
        held_reasons = []
        if any(x == "differs" for x in bad.values()):
            held_reasons.append("member's VCF differs")
        if any(x in ("unknown", "absent") for x in bad.values()):
            held_reasons.append("member '.' or absent")
        if any(x == "crossing" for x in mv.values()) or any(x == "crossing" for x in others.values()):
            held_reasons.append("record crosses the window")
        if carriers:
            held_reasons.append("non-member carries it")
        if maybe:
            held_reasons.append("non-member '.'")
        reasons = [f"ineligible name ({why})"] if why else held_reasons
        edge_explains = sum(
            1 for h, x in bad.items() if x == "differs" and per.get(h) and per[h]["withEdge"] == want
        )
        results.append({
            "row": i,
            "lead": i == lead,
            "name": r["name"],
            "reference": r["reference"],
            "members": len(members),
            "qualifies": not reasons,
            "reasons": reasons,
            "ineligible": why,
            "heldAs": want,
            "heldReasons": held_reasons,
            "memberVerdicts": dict(Counter(mv.values())),
            "badMembers": {h: bad_detail(h, x) for h, x in bad.items()},
            "edgeExplains": edge_explains,
            "spansRecords": spans,
            "nonMemberCarriers": {h: bad_detail(h, "carries") for h in carriers},
            "carriersElsewhere": elsewhere,
            "nonMemberUnknown": {h: bad_detail(h, "unknown") for h in maybe},
            "marks": [[m.get("kind"), m.get("refStart"), m.get("refEnd"), m.get("refLength"), m.get("altLength")] for m in r["marks"]],
        })

    report = {
        "id": page["id"], "kind": page["kind"], "window": [region["chrom"], start, end], "floor": floor,
        "plant": page.get("plant"),
        "insideRecords": len(inside), "crossingRecords": [[r["pos"], r["lens"][0]] for r in crossing if max(r["lens"]) >= floor],
        "unreadable": unreadable, "haplotypes": len(per),
        "dotHaplotypes": sum(1 for v in per.values() if v["dots"]),
        "anchorless": sum(1 for v in per.values() if v["anchorless"]),
        "rows": results,
    }
    json.dump(report, open(out_path, "w"), indent=1)
    print(f"{page['id']} {region['chrom']}:{start}-{end} floor {floor} plant {plant or '-'}: "
          f"{len(inside)} inside, {len(report['crossingRecords'])} crossing at floor, unreadable {len(unreadable)}, "
          f"haps {len(per)}, with '.' {report['dotHaplotypes']}")
    for x in results:
        print(f"  {'LEAD ' if x['lead'] else ''}row {x['row']} [{x['members']}] {x['name']!r}: "
              f"{'QUALIFIES' if x['qualifies'] else '; '.join(x['reasons'])} {x['memberVerdicts']}"
              f"{' (held as marks: ' + ('would qualify' if not x['heldReasons'] else '; '.join(x['heldReasons'])) + ')' if x['ineligible'] else ''}"
              f"{' carriers ' + str(len(x['nonMemberCarriers'])) + ' (elsewhere ' + str(len(x['carriersElsewhere'])) + ')' if x['nonMemberCarriers'] else ''}"
              f"{' nonmember-dot ' + str(len(x['nonMemberUnknown'])) if x['nonMemberUnknown'] else ''}"
              f"{' spans ' + ','.join(x['spansRecords']) if x['spansRecords'] else ''}")


if __name__ == "__main__":
    main(*sys.argv[1:])
