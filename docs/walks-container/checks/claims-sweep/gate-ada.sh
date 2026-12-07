#!/bin/bash
# gate-ada.sh [--core <tgz>] [--reader <tgz>] [--hubs <website dir on ada>]: gate.sh on ada, where the walk file is.
# Run elsewhere, it copies the tarballs to ada and runs gate.sh there from gfa-to-tabix's origin/main, kept in a
# clone of its own (~/work/claims-gate/gfa-to-tabix); run on ada, it runs that clone's gate.sh in place.
set -eu
clone='$HOME/work/claims-gate/gfa-to-tabix'
gate=docs/walks-container/checks/claims-sweep/gate.sh
stamp=$(date +%Y%m%d-%H%M%S)-$$
args=()
files=()
while [ $# -gt 0 ]; do
  case $1 in
    --core | --reader) files+=("$2"); args+=("$1" "\$HOME/work/claims-gate/in/$stamp/$(basename "$2")"); shift 2 ;;
    --hubs) args+=("$1" "$2"); shift 2 ;;
    *) echo "usage: $0 [--core <tgz>] [--reader <tgz>] [--hubs <website dir on ada>]" >&2; exit 2 ;;
  esac
done
remote="set -eu
[ -d $clone ] || git clone -q https://github.com/GMOD/gfa-to-tabix $clone
git -C $clone fetch -q origin && git -C $clone checkout -q --detach origin/main
STORE=\$HOME/work/walks8-gates/pnpm-store bash $clone/$gate ${args[*]}"
if [ "$(hostname)" = Ada ]; then
  for f in "${files[@]}"; do mkdir -p "$HOME/work/claims-gate/in/$stamp" && cp "$f" "$HOME/work/claims-gate/in/$stamp/"; done
  bash -c "$remote"
else
  ssh ada "mkdir -p ~/work/claims-gate/in/$stamp"
  [ ${#files[@]} -eq 0 ] || scp -q "${files[@]}" "ada:work/claims-gate/in/$stamp/"
  ssh ada "$remote"
fi
