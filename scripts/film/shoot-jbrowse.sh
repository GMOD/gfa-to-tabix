#!/usr/bin/env bash
# Shoots live JBrowse at RHD twice, at one place and size: as the graph track opens, and with three chromosomes' routes lit.
#   shoot-jbrowse.sh <work dir>      writes docs/figures/rhd-jbrowse.png and rhd-threads.png, which docs/walk-file-at-rhd.md and the film both show
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
work=$1
url() {
  python3 -I - "$1" <<'PY'
import json, sys, urllib.parse
# HG00097 goes through RHD, HG00099 skips it, HG01106 has a second copy
walks = [('HG00097#1#CM094060.1', '#2f7fb8'), ('HG00099#1#JBHDWO010000005.1', '#c8232c'), ('HG01106#1#CM087949.1', '#8e4fa8')]
track = {'trackId': 'hprc_minigraph_segments', 'type': 'LinearGraphDisplay', 'height': 400, 'legend': {'show': False}}
if sys.argv[1] == 'rhd-threads':
    track['data'] = {'haplotypes': [w.rsplit('#', 1)[0] for w, _ in walks]}
    track['walks'] = [{'name': w, 'label': w.split('#')[0], 'encoding': {'color': {'value': c}}} for w, c in walks]
view = {'type': 'LinearGenomeView', 'assembly': 'hg38', 'loc': 'chr1:25,255,001-25,345,000', 'tracks': [track]}
q = lambda s: urllib.parse.quote(s, safe='')
print('https://jbrowse.org/code/jb2/main/?config=' + q('https://jbrowse.org/pangenome/hprc-grch38/config.json') + '&session=spec-' + q(json.dumps({'views': [view]})))
PY
}
mkdir -p "$work/shots"
# each picture is cut to the graph, below the track's buttons, with the reference at one height in both
for shot in rhd-jbrowse:740 rhd-threads:772; do
  name=${shot%:*}
  (cd "$work" && node "$here/shoot-live.mjs" "$(url $name)" "shots/$name-page.png" 820 760 3 45 | head -c 80
   magick "shots/$name-page.png" -crop "2412x990+24+${shot#*:}" +repage "$here/../../docs/figures/$name.png") &
done
wait
