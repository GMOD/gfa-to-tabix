#!/usr/bin/env bash
# Gathers what web/film.html loads into <work>/web. Run the traces and narrate.py first.
#
#   build.sh <work dir>      holds file.json drawing.json paths.json cut.json rhd-genes.json voice/ fonts/ shots/ live/
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$1
mkdir -p "$work/web/data/live" "$work/web/fonts"
cp "$here"/web/*.{html,js} "$work/web/"
cp "$work"/{file,drawing,paths,cut}.json "$work/voice/timing.json" "$work/web/data/"
cp "$work"/shots/{jbrowse-rhd,jbrowse-chr1,page-rhd}.png "$work/web/data/"
rsync -a --delete "$work/live/" "$work/web/data/live/"
python3 -I - "$work" <<'PY'
import json, sys
rows = json.load(open(f'{sys.argv[1]}/rhd-genes.json'))['ncbiRefSeqSelect']
spans = lambda r: list(zip(*([int(n) for n in r[k].strip(',').split(',')] for k in ('exonStarts', 'exonEnds'))))
json.dump([dict(name=r['name2'], start=r['txStart'], end=r['txEnd'], exons=spans(r)) for r in rows], open(f'{sys.argv[1]}/web/data/genes.json', 'w'))
PY

# the second film
[ ! -d "$work/voice-claims" ] || { cp "$work"/{copies,claims,board,table}.json "$work/web/data/"; cp "$work/voice-claims/timing.json" "$work/web/data/timing-claims.json"; node "$here/check-claims.mjs" "$work/web"; }
node "$here/check-words.mjs" "$work/web"
