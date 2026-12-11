#!/bin/bash
# gate-ada.sh --reader <tgz>: the nightly VCF check before a release. On ada, where the walk file and the VCF are, it
# installs @gmod/gfa-tabix from the packed <tgz> (plant.sh), reads windows.tsv through it with vcf-nightly.mjs, niced
# and memory-capped (run.sh), and holds every call to expected.tsv as scheduled.sh holds the published reader. Run
# elsewhere, it copies the tarball and this folder's check to ada, into ~/<VCF_GATE_DIR>/<stamp>/ (default
# work/vcf-gate); run on ada, it copies them there itself. Prints the summary and the run's directory, removes the
# installed stack, and exits 1 where a call is red or the install fails. Warns first where the last scheduled
# nightly failed.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
[ $# -eq 2 ] && [ "$1" = --reader ] && [ -f "$2" ] || { echo "usage: $0 --reader <tgz>" >&2; exit 2; }
tgz=$2
dir=${VCF_GATE_DIR:-work/vcf-gate}/$(date +%Y%m%d-%H%M%S)-$$
staged=$(mktemp -d)
trap 'rm -rf "$staged"' EXIT
cp "$here/vcf-nightly.mjs" "$here/run.sh" "$here/plant.sh" "$here/expected.tsv" "$here/windows.tsv" "$tgz" "$staged/"
remote="set -u
cd \$HOME/$dir || exit 1
last=\$(ls -d \$HOME/work/vcf-nightly/scheduled/*/ 2>/dev/null | tail -1)
[ -z \"\$last\" ] || { [ \"\$(cat \"\$last/status\" 2>/dev/null)\" != FAIL ] && ! grep -qF \"\$last\" \$HOME/work/vcf-nightly/FAILED 2>/dev/null; } ||
  echo \"warning: the scheduled VCF nightly in \$last failed\" >&2
export PATH=\$HOME/.local/node/bin:\$PATH
export STORE=\$HOME/work/walks8-gates/pnpm-store
export WALKS=\$HOME/work/walks8-gates/agents/claims-sweep/data/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz
export VCF=/mnt/sdb/cdiesh/vcfcheck/vcf/hprc-v2.1-mc-grch38.raw.vcf.gz
if bash plant.sh stack reader@$(basename "$tgz") > install.log 2>&1; then
  EXPECTED=expected.tsv bash run.sh stack windows.tsv out > run.log 2>&1
  status=\$?
  gzip -f out/rows.tsv
  cat out/summary.txt 2>/dev/null || tail -20 run.log
else
  status=1
  tail -20 install.log
fi
rm -rf stack
echo \"run: ada:\$HOME/$dir\"
exit \$status"
if [ "$(hostname)" = Ada ]; then
  mkdir -p "$HOME/$dir"
  cp "$staged"/* "$HOME/$dir/"
  bash -c "$remote"
else
  rsync -a --rsync-path="mkdir -p ~/$dir && rsync" "$staged/" "ada:$dir/"
  ssh ada bash <<< "{
$remote
}"
fi
