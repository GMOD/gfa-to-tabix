#!/bin/bash
# plant.sh <stack dir> <fault> [version]: installs @gmod/gfa-tabix at [version] (default the latest on npm; a path
# ending in .tgz installs that packed tarball) into <stack dir> with copied files, so a patch touches no shared store,
# and plants one fault in its esm build:
#   reader@<version>  that release unpatched (or a tarball, as reader@<path>.tgz): reader@13.4.0 reads 409 haplotypes at chr2:92.04 Mb as a deletion of
#                     the whole window and leaves 426 at chr16:34.55 Mb with nothing
#                     covered (fixed in 13.4.1)
#   dropwalks   every seventh haplotype getFormsForRange returns has nothing covered and no departure
#   shift       every departure 1 bp right of where it lies
#   swap        HG00097#1 and HG00097#2 swap what getFormsForRange returns
#   dropsv      departures of 50 bp or more on either side are dropped
#   netoff      an insertion's own sequence 1 bp longer
#   clean       none: the release as published
#   jump        every fifth haplotype gains a departure jumping over the whole read, as a false deletion of it
#   unloaded    departures of 50 bp or more on either side say the read did not load them (loaded: false)
#   strands     every step of the fragments getCutForRange returns takes the other strand, so no pass a haplotype
#               makes over a site it passes twice reads as any allele's traversal
# Exits 1 where the patch's text is not in the build exactly once, so a plant that no longer applies cannot pass for one
# that the check misses.
set -eu
dir=$1
fault=$2
version=${3:-}
export PATH=$HOME/.local/node/bin:$PATH
case $fault in reader@*) version=${fault#reader@} ;; esac
[ -n "$version" ] || version=$(npm view @gmod/gfa-tabix version)
case $version in *.tgz) version=file:$(cd "$(dirname "$version")" && pwd)/$(basename "$version") ;; esac
mkdir -p "$dir"
printf '{ "private": true, "type": "module", "dependencies": { "@gmod/gfa-tabix": "%s" } }\n' "$version" > "$dir/package.json"
(cd "$dir" && nice -n 10 npx -y pnpm@10 install --package-import-method copy --store-dir "${STORE:?}" > install.log 2>&1)
esm=$(cd "$dir/node_modules/@gmod/gfa-tabix/esm" && pwd -P)
patch() {
  node -e '
    const fs = require("node:fs")
    const [file, from, to] = process.argv.slice(1)
    const text = fs.readFileSync(file, "utf8")
    if (text.split(from).length !== 2) {
      console.error(`plant: ${file} holds ${JSON.stringify(from)} ${text.split(from).length - 1} times, not once`)
      process.exit(1)
    }
    fs.writeFileSync(file, text.replace(from, to))
  ' "$esm/$1" "$2" "$3"
}
ret='        return haplotypes;
    }'
case $fault in
  reader@* | clean) ;;
  dropwalks)
    patch walkFile.js "$ret" '        haplotypes.forEach((h, i) => { if (i % 7 === 3) { h.covered = []; h.departures = []; } });
'"$ret" ;;
  shift)
    patch walkDepartures.js 'refStart: c.from,' 'refStart: c.from + 1,'
    patch walkDepartures.js 'refEnd: repeated > 0 ? c.from : c.to,' 'refEnd: (repeated > 0 ? c.from : c.to) + 1,' ;;
  swap)
    patch walkFile.js "$ret" '        { const a = haplotypes.find(h => h.haplotype === "HG00097#1"), b = haplotypes.find(h => h.haplotype === "HG00097#2"); if (a && b) { [a.haplotype, b.haplotype] = [b.haplotype, a.haplotype]; } }
'"$ret" ;;
  dropsv)
    patch walkFile.js "$ret" '        for (const h of haplotypes) { h.departures = h.departures.filter(d => d.altLength < 50 && d.refEnd - d.refStart < 50); }
'"$ret" ;;
  netoff)
    patch walkDepartures.js 'altLength: c.ownBp + c.invertedBp + repeated,' 'altLength: c.ownBp + c.invertedBp + repeated + (c.ownBp > c.to - c.from ? 1 : 0),' ;;
  jump)
    patch walkFile.js "$ret" '        haplotypes.forEach((h, i) => { if (i % 5 === 2 && h.covered.length > 0) { h.departures.push({ refStart: start, refEnd: end, altLength: 0, invertedBp: 0, repeatedBp: 0 }); } });
'"$ret" ;;
  unloaded)
    patch walkFile.js "$ret" '        for (const h of haplotypes) { for (const d of h.departures) { if (d.altLength >= 50 || d.refEnd - d.refStart >= 50) { d.loaded = false; } } }
'"$ret" ;;
  strands)
    patch walkFile.js 'async getCutForRange(refName, start, end, opts = {}) {' 'async getCutForRange(refName, start, end, opts = {}) { const cut = await this.unplantedCutForRange(refName, start, end, opts); cut.fragments.forEach(f => { f.rev = f.rev.map(r => 1 - r); }); return cut; }
    async unplantedCutForRange(refName, start, end, opts = {}) {' ;;
  *) echo "plant: no fault $fault" >&2; exit 1 ;;
esac
echo "planted $fault on @gmod/gfa-tabix $(node -p "require('$esm/../package.json').version")"
