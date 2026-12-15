"""Per-locus lead rows and counts over every row, from namecheck.py's outputs.

Usage: python3 -I summarize.py OUT_DIR ROWS_DIR
"""

import glob
import json
import sys
from collections import Counter


def short(row):
    bad = row["badMembers"]
    kinds = Counter(v["verdict"] for v in bad.values())
    bits = []
    differs = {h: v for h, v in bad.items() if v["verdict"] == "differs"}
    if differs:
        sample = list(differs.items())[:4]
        bits.append(
            f"differs {len(differs)}"
            + (f" (edge records explain {row['edgeExplains']})" if row["edgeExplains"] else "")
            + ": "
            + "; ".join(f"{h} VCF {v['vcf']} sizes {[s[:2] for s in v['sizes']]} page {v['page']['own']}" for h, v in sample)
        )
    if kinds.get("crossing"):
        hs = [h for h, v in bad.items() if v["verdict"] == "crossing"]
        bits.append(f"member calls a crossing record {len(hs)}")
    if kinds.get("unknown") or kinds.get("absent"):
        hs = [h for h, v in bad.items() if v["verdict"] in ("unknown", "absent")]
        bits.append(f"member '.'/absent {len(hs)}: {' '.join(hs[:8])}")
    if row["nonMemberCarriers"]:
        c = row["nonMemberCarriers"]
        bits.append(
            f"non-member carries {len(c)} (elsewhere {len(row['carriersElsewhere'])}): "
            + "; ".join(f"{h} page row {v['page']['row']!r} own {v['page']['own']} unplaced {v['page']['unplaced']} notReadWhole {v['page']['notReadWhole']}" for h, v in list(c.items())[:4])
        )
    if row["nonMemberUnknown"]:
        bits.append(f"non-member '.' {len(row['nonMemberUnknown'])}: {' '.join(list(row['nonMemberUnknown'])[:8])}")
    return " | ".join(bits)


def main(out_dir, rows_dir):
    tally = Counter()
    lead_tally = Counter()
    for kind in ("listed", "curated"):
        for path in sorted(glob.glob(f"{rows_dir}/*.rows.json")):
            page = json.load(open(path))
            if page["kind"] != kind:
                continue
            try:
                d = json.load(open(f"{out_dir}/{page['id']}.json"))
            except FileNotFoundError:
                print(f"\n## {page['id']} ({kind}): no check ({page.get('error', '').splitlines()[0] if page.get('error') else 'rows ' + str(len(page.get('rows', [])))}, tooManyUnplaced {page.get('tooManyUnplaced')}, formsError {page.get('formsError')})")
                lead_tally[(kind, "no rows")] += 1
                continue
            print(f"\n## {d['id']} ({kind}) {d['window'][0]}:{d['window'][1]}-{d['window'][2]} floor {d['floor']}; "
                  f"{d['insideRecords']} records inside, crossing at floor {d['crossingRecords']}, unreadable {len(d['unreadable'])}, "
                  f"haplotypes {d['haplotypes']}, with '.' {d['dotHaplotypes']}")
            for r in d["rows"]:
                verdict = "QUALIFIES" if r["qualifies"] else "; ".join(r["reasons"])
                mark = "LEAD " if r["lead"] else ""
                print(f"  {mark}row {r['row']} [{r['members']}] {r['name']!r}: {verdict}")
                if not r["qualifies"]:
                    if r["ineligible"]:
                        print(f"      held as its marks {r['heldAs']}: {'would qualify' if not r['heldReasons'] else '; '.join(r['heldReasons'])}")
                    detail = short(r)
                    if detail:
                        print(f"      {detail}")
                for reason in r["reasons"] or ["qualifies"]:
                    tally[(kind, "reference" if r["reference"] else "lead" if r["lead"] else "other", reason.split(" (")[0])] += 1
                if r["lead"]:
                    lead_tally[(kind, "qualifies" if r["qualifies"] else r["reasons"][0].split(" (")[0])] += 1
            if not any(r["lead"] for r in d["rows"]):
                lead_tally[(kind, "no lead row")] += 1
    print("\n## Lead rows")
    for k, n in sorted(lead_tally.items()):
        print(f"  {k}: {n}")
    print("\n## Every row, by reason (a row may have several)")
    for k, n in sorted(tally.items()):
        print(f"  {k}: {n}")


if __name__ == "__main__":
    main(*sys.argv[1:])
