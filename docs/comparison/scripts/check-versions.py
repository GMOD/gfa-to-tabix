#!/usr/bin/env python3
"""check-versions.py [--offline]

Fails when docs/comparison/results was measured with an older minor version
of gfa-to-tabix, @gmod/gfa-tabix or gfaidx than the latest one: Cargo.toml's
version, npm's latest and GitHub's latest release.

results/behind.tsv lists the lags allowed while a re-measurement is owed, one
`tool measured latest` row each. A row allows that exact pair, so the next
release of the tool fails the check again, and a row that no longer applies
fails it too.

--offline checks gfa-to-tabix alone. Without it, a lookup that fails is an
error.
"""
import json
import os
import pathlib
import re
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[3]
RESULTS = ROOT / "docs/comparison/results"
NPM = "https://registry.npmjs.org/@gmod%2fgfa-tabix/latest"
GITHUB = "https://api.github.com/repos/fawaz-dabbaghieh/gfaidx/releases/latest"


def fetched(url, field):
    headers = {"User-Agent": "check-versions"}
    # CI runners share IPs, so GitHub's unauthenticated limit runs out there
    token = os.environ.get("GITHUB_TOKEN")
    if token and url.startswith("https://api.github.com/"):
        headers["Authorization"] = f"Bearer {token}"
    request = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)[field].lstrip("v")


def measured():
    versions = (RESULTS / "versions.txt").read_text()
    return {
        "gfa-to-tabix": re.search(r"^gfa-to-tabix (\S+)", versions, re.M).group(1),
        "gfaidx": re.search(r"^gfaidx ([^\s,]+)", versions, re.M).group(1),
        "@gmod/gfa-tabix": (RESULTS / "graph-walks.commit.txt").read_text().split()[0],
    }


def latest(offline):
    cargo = (ROOT / "Cargo.toml").read_text()
    local = {"gfa-to-tabix": re.search(r'^version = "(.+)"', cargo, re.M).group(1)}
    remote = (
        {}
        if offline
        else {"@gmod/gfa-tabix": fetched(NPM, "version"), "gfaidx": fetched(GITHUB, "tag_name")}
    )
    return {**local, **remote}


def minor(version):
    return version.split(".")[:2]


def allowed():
    path = RESULTS / "behind.tsv"
    rows = path.read_text().splitlines() if path.exists() else []
    return {tuple(row.split("\t")) for row in rows if row}


def failures(measured_versions, latest_versions, allowances):
    behind = {
        (tool, measured_versions[tool], version)
        for tool, version in latest_versions.items()
        if minor(measured_versions[tool]) != minor(version)
    }
    checked = {row for row in allowances if row[0] in latest_versions}
    return [
        f"{tool} was measured at {was}, and the latest is {now}: rerun docs/comparison/scripts"
        for tool, was, now in sorted(behind - allowances)
    ] + [
        f"results/behind.tsv allows {tool} {was} behind {now}, which no longer holds: delete the row"
        for tool, was, now in sorted(checked - behind)
    ]


def main():
    found = failures(measured(), latest("--offline" in sys.argv[1:]), allowed())
    for line in found:
        print(f"check-versions: {line}")
    print(f"check-versions: {len(found)} failures")
    sys.exit(1 if found else 0)


if __name__ == "__main__":
    main()
