#!/bin/bash
# guard.sh UNIT TOTAL_GB FREE_GB: kills UNIT's processes when together they hold more than TOTAL_GB,
# or when the machine has less than FREE_GB available. For a machine whose user units have no memory controller (cgroup v1).
# Each process also gets an address-space ceiling of TOTAL_GB and is the kernel's first choice if memory runs out.
unit=$1 total=$(($2 * 1048576)) free=$(($3 * 1048576)) peak=0 low=999999999
procs() { cat "/sys/fs/cgroup/systemd$(systemctl --user show "$unit" -p ControlGroup --value)/cgroup.procs" 2>/dev/null; }
while [ "$(systemctl --user is-active "$unit")" = active ]; do
  sum=0
  for p in $(procs); do
    prlimit --pid "$p" --as=$((total * 1024)) 2>/dev/null
    echo 1000 2>/dev/null > "/proc/$p/oom_score_adj"
    r=$(awk '/^VmRSS/{print $2}' "/proc/$p/status" 2>/dev/null); sum=$((sum + ${r:-0}))
  done
  avail=$(awk '/^MemAvailable/{print $2}' /proc/meminfo)
  [ $sum -gt $peak ] && peak=$sum; [ "$avail" -lt $low ] && low=$avail
  if [ $sum -gt $total ] || [ "$avail" -lt $free ]; then
    systemctl --user kill -s KILL "$unit"
    echo "$(date '+%F %T') KILLED $unit: it held $((sum / 1048576)) GB, $((avail / 1048576)) GB available"; exit 1
  fi
  sleep 1
done
echo "$(date '+%F %T') $unit ended by itself; peak $((peak / 1024)) MB, least available $((low / 1048576)) GB"
