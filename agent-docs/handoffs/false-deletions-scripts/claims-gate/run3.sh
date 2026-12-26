#!/bin/bash
# the gate as it will land, on the published 40.3.0, and jb2hubs' main with the packages of its own lockfile
cd /tmp/claude-1001/s/834972412892/scratchpad/claimslocal; export WALKS=/tmp/claude-1001/s/834972412892/scratchpad/claimslocal/walks/hprc-v2.1-mc-grch38.gapmarks.GRCh38.walks.gz TMPDIR=/tmp/claude-1001/s/834972412892/scratchpad/claimslocal/tmp STORE=/tmp/claude-1001/s/834972412892/scratchpad/claimslocal/store; rm -f done3.txt
( bash f/docs/walks-container/checks/claims-sweep/gate.sh > plainf.out 2>&1; echo "plain $?" >> done3.txt ) &
( bash f2/docs/walks-container/checks/claims-sweep/hubs-stack.sh /tmp/claude-1001/s/834972412892/scratchpad/claimslocal/hubsnow - > stack.now.out 2>&1 && bash f2/docs/walks-container/checks/claims-sweep/gate.sh --hubs /tmp/claude-1001/s/834972412892/scratchpad/claimslocal/hubsnow > hubsnow.out 2>&1; echo "hubs $?" >> done3.txt ) &
wait; echo ALLDONE >> done3.txt
