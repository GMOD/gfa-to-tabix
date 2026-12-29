#!/usr/bin/env bash
# Shoots live JBrowse at RHD with three chromosomes' routes, none lit, then one, two and three lit, on one layout:
#   shoot-threads.sh <work dir>      writes shots/threads-{0,1,2,3}.png
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$1
url() {
  python3 -I - "$1" <<'PY'
import json, sys, urllib.parse
# HG00097 goes through RHD, HG00099 skips it, HG01106 has a second copy
walks = [('HG00097#1#CM094060.1', '#2f7fb8'), ('HG00099#1#JBHDWO010000005.1', '#c8232c'), ('HG01106#1#CM087949.1', '#8e4fa8')]
lit = int(sys.argv[1])
track = {
    'trackId': 'hprc_minigraph_segments', 'type': 'LinearGraphDisplay', 'height': 400, 'legend': {'show': False},
    'data': {'haplotypes': [w.rsplit('#', 1)[0] for w, _ in walks]},
    'walks': [{'name': w, 'label': w.split('#')[0], 'encoding': {'color': {'value': c if i < lit else '#d5dade'}}} for i, (w, c) in enumerate(walks)],
}
view = {'type': 'LinearGenomeView', 'assembly': 'hg38', 'loc': 'chr1:25,255,001-25,345,000', 'tracks': [track]}
q = lambda s: urllib.parse.quote(s, safe='')
print('https://jbrowse.org/code/jb2/main/?config=' + q('https://jbrowse.org/pangenome/hprc-grch38/config.json') + '&session=spec-' + q(json.dumps({'views': [view]})))
PY
}
for lit in 0 1 2 3; do
  (cd "$work" && node "$here/shoot-live.mjs" "$(url $lit)" "shots/threads-$lit.png" 820 760 3 45 | head -c 80
   magick "shots/threads-$lit.png" -crop 2412x984+24+788 +repage "shots/threads-$lit.png") &
done
wait
