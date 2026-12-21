#!/bin/sh
# usage: sh lab/m3-robust/run.sh (repo root; needs test annotations + lab/m3-candidate/run.sh already built .agent-work/m3/{master,full6})
set -e
SRC=${HAGRID_DIR:-$HOME/.cache/agent-data/kitty-pose/hagrid-v2}/annotations/test
O=.agent-work/m3r; mkdir -p $O
for sg in 0 0.01 0.02 0.04 0.06; do
  node lab/m3-robust/noisy.mjs $SRC $O/n $sg
  for v in master full6; do
    node .agent-work/m3/$v/demo/eval-hagrid.js --dir $O/n --aspect 0.75 --json > $O/$v.$sg.json
  done
  rm -rf $O/n
done
node lab/m3-robust/table.mjs $O
