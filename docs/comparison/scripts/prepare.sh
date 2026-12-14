#!/usr/bin/env bash
# On ada, after setup.sh has copied the sources: builds gfa-to-tabix in release mode, fetches the gfaidx 2.3.2 release binary, fusepy for pagelog.py and @gmod/gfa-tabix's dependencies, and the inputs into in/ and genome/: HPRC v2.1 Minigraph-Cactus chr22 cut from the GRCh38 GBZ with vg chunk and vg convert -f, HPRC release 2 pggb chrY, and jbrowse.org's whole-genome format 8 walk files. Each download first checks that ~/work keeps 50 GB free
set -euo pipefail
cd ~/work/gfaidx-compare
VG=${VG:-~/bin/vg}
S3=https://s3-us-west-2.amazonaws.com/human-pangenomics/pangenomes/freeze/release2
HOSTED=https://jbrowse.org/demos/hprc
RELEASE=https://github.com/fawaz-dabbaghieh/gfaidx/releases/download/v2.3.2/gfaidx-v2.3.2-linux-x86_64.tar.gz
export PATH=~/.local/node/bin:$PATH
mkdir -p dl in genome

room() {
  free=$(df --output=avail -BG ~/work | tail -1 | tr -dc 0-9)
  if [ "$free" -lt $((50 + $1)) ]; then
    echo "~/work has ${free} GB free, under 50 GB once $2 takes $1 GB" >&2
    exit 1
  fi
}

[ -s dl/gfaidx.tar.gz ] || curl -fsSL -o dl/gfaidx.tar.gz $RELEASE
tar xzf dl/gfaidx.tar.gz -C dl
[ -x venv/bin/python ] || python3 -m venv venv
venv/bin/pip install -q fusepy
(cd src && nice -n 10 cargo build --release -j 8)
(cd graph-walks && pnpm install --frozen-lockfile --prod)

if [ ! -s in/pggbY.gfa ]; then
  room 12 pggbY.gfa
  curl -fsSL -o in/pggbY.gfa.zst $S3/pggb/gfas/by-chromosome/20251014_hprc25272.p98-k311.chrY.gfa.zst
  nice -n 10 zstd -q -d --rm in/pggbY.gfa.zst -o in/pggbY.gfa
fi

if [ ! -s in/mc22.gfa ]; then
  room 16 'the GRCh38 GBZ and mc22.gfa'
  [ -s in/grch38.gbz ] || curl -fsSL -o in/grch38.gbz $S3/minigraph-cactus/v2.1/hprc-v2.1-mc-grch38/hprc-v2.1-mc-grch38.gbz
  systemd-run --user --scope -q -p MemoryMax=48G -p MemorySwapMax=0 \
    nice -n 10 /usr/bin/time -f 'chunk: %e s, %M KB' $VG chunk -t 8 --gbz -x in/grch38.gbz --contig chr22 -b in/mc22.chunk > in/chunk.log 2>&1
  systemd-run --user --scope -q -p MemoryMax=48G -p MemorySwapMax=0 \
    nice -n 10 $VG convert -f in/mc22.chunk*.gbz > in/mc22.gfa.part 2>> in/chunk.log
  mv in/mc22.gfa.part in/mc22.gfa
  rm -f in/mc22.chunk*.gbz in/grch38.gbz
fi

for f in hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz hprc-v2.1-mc-chm13-f8.CHM13.walks.gz; do
  if [ ! -s genome/$f.idx ]; then
    room 2 $f
    curl -fsSL -o genome/$f $HOSTED/$f
    curl -fsSL -o genome/$f.idx $HOSTED/$f.idx
    curl -fsSI $HOSTED/$f | grep -iE '^(last-modified|etag):' | tr -d '\r' > genome/$f.headers
  fi
done
echo done > prepare.done
