#!/bin/bash
# gate-ada.sh [--core <tgz>] [--reader <tgz>] [--hubs <jb2hubs website dir>]: gate.sh on ada, where the walk file is,
# from gfa-to-tabix's origin/main, kept in a clone of its own (~/work/claims-gate/gfa-to-tabix). Run elsewhere, it
# copies the tarballs and the jb2hubs website's src and lockfile to ada, where hubs-stack.sh installs the packages
# the page reads at its lockfile's versions, with the tarballs in place of their packages; run on ada, it reads a
# --hubs dir with its node_modules in place. A --hubs dir outside a git checkout takes the pnpm-lock.yaml beside it.
# Prints a warning where the scheduled full sweep, or the scheduled VCF nightly (../vcf-nightly), last failed.
set -eu
clone='$HOME/work/claims-gate/gfa-to-tabix'
sweep=docs/walks-container/checks/claims-sweep
stamp=$(date +%Y%m%d-%H%M%S)-$$
in="\$HOME/work/claims-gate/in/$stamp"
args=()
files=()
tgz_env=
hubs=
while [ $# -gt 0 ]; do
  case $1 in
    --core | --reader)
      files+=("$2")
      args+=("$1" "$in/$(basename "$2")")
      tgz_env+="$( [ "$1" = --core ] && echo CORE_TGZ || echo READER_TGZ )=$in/$(basename "$2") "
      shift 2 ;;
    --hubs) hubs=$(cd "$2" && pwd); shift 2 ;;
    *) echo "usage: $0 [--core <tgz>] [--reader <tgz>] [--hubs <jb2hubs website dir>]" >&2; exit 2 ;;
  esac
done
lockfile=
[ -z "$hubs" ] || lockfile=$(git -C "$hubs" rev-parse --show-toplevel 2>/dev/null || dirname "$hubs")/pnpm-lock.yaml
remote() {
  local hubs_dir=$1
  echo "set -eu
[ -d $clone ] || git clone -q https://github.com/GMOD/gfa-to-tabix $clone
git -C $clone fetch -q origin && git -C $clone checkout -q --detach origin/main
export STORE=\$HOME/work/walks8-gates/pnpm-store
last=\$(ls -d \$HOME/work/claims-gate/scheduled/*/ 2>/dev/null | tail -1)
[ -z \"\$last\" ] || [ \"\$(cat \"\$last/status\" 2>/dev/null)\" != FAIL ] || echo \"warning: the scheduled full sweep in \$last failed\" >&2
nightly=\$(ls -d \$HOME/work/vcf-nightly/scheduled/*/ 2>/dev/null | tail -1)
[ -z \"\$nightly\" ] || { [ \"\$(cat \"\$nightly/status\" 2>/dev/null)\" != FAIL ] && ! grep -qF \"\$nightly\" \$HOME/work/vcf-nightly/FAILED 2>/dev/null; } ||
  echo \"warning: the scheduled VCF nightly in \$nightly failed\" >&2
${hubs_dir:+[ -d $hubs_dir/node_modules ] || $tgz_env bash $clone/$sweep/hubs-stack.sh $hubs_dir -}
bash $clone/$sweep/gate.sh ${args[*]} ${hubs_dir:+--hubs $hubs_dir}"
}
if [ "$(hostname)" = Ada ]; then
  for f in "${files[@]}"; do mkdir -p "$HOME/work/claims-gate/in/$stamp" && cp "$f" "$HOME/work/claims-gate/in/$stamp/"; done
  [ -z "$hubs" ] || [ -d "$hubs/node_modules" ] || { echo "$hubs has no node_modules: pnpm install first" >&2; exit 1; }
  bash -c "$(remote "$hubs")"
else
  staged=$(mktemp -d)
  [ ${#files[@]} -eq 0 ] || cp "${files[@]}" "$staged/"
  if [ -n "$hubs" ]; then
    mkdir -p "$staged/hubs"
    cp -a "$hubs/src" "$staged/hubs/src"
    for tree in "$hubs/pangenome-lanes" "$hubs/../hubtools" "$hubs/hubtools"; do
      [ ! -d "$tree/src" ] || [ -d "$staged/hubs/$(basename "$tree")" ] || { mkdir -p "$staged/hubs/$(basename "$tree")" && cp -a "$tree/src" "$staged/hubs/$(basename "$tree")/src"; }
    done
    cp "$lockfile" "$staged/hubs/pnpm-lock.yaml"
  fi
  rsync -a --rsync-path="mkdir -p ~/work/claims-gate/in/$stamp && rsync" "$staged/" "ada:work/claims-gate/in/$stamp/"
  rm -rf "$staged"
  ssh ada bash <<< "{
$(remote "${hubs:+$in/hubs}")
}"
fi
