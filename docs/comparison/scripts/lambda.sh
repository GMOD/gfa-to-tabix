#!/usr/bin/env bash
# On lambda, whose other users keep a steady load near 3 on 20 cores, with ada's results/ copied in: builds there with lambda's own Rust and @gmod/gfa-tabix install, checks its files have the sizes ada's had, keeps ada's window results, then times. Loads are gated at MAX_LOAD (6)
set -euo pipefail
cd ~/work/gfaidx-compare
export PATH=~/.cargo/bin:~/.local/node/bin:$PATH MAX_LOAD=${MAX_LOAD:-6}
(cd src && nice -n 10 cargo build --release -j 8)
(cd graph-walks && pnpm install --frozen-lockfile --prod)
tar xzf dl/gfaidx.tar.gz -C dl
rm -rf results.ada && mv results results.ada
./build.sh
diff results.ada/sizes.tsv results/sizes.tsv
cp -n results.ada/* results/
rm -f results/*.times.*
./times.sh
