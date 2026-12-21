#!/bin/sh
# usage: sh run.sh  (from repo root; needs HaGRID test+val annotations fetched). Builds patched copies of memes.js and runs the real eval on each.
set -e
OUT=${OUT:-.agent-work/m3}; rm -rf $OUT; mkdir -p $OUT
mk() { # name shakaT2 tp up
  d=$OUT/$1; mkdir -p $d; cp -r demo $d/demo; cp package.json $d/ 2>/dev/null || true
  node lab/m3-candidate/patch.mjs memes.js $d/memes.js "$2" "$3" "$4"
}
mk master "" "" ""
mk shaka2 .2 "" ""
mk shaka2_tp6 .2 .6 ""
mk shaka2_tp8 .2 .8 ""
mk full6 .2 .6 .25
mk full8 .2 .8 .25
for v in master shaka2 shaka2_tp6 shaka2_tp8 full6 full8; do for s in test val; do
  node $OUT/$v/demo/eval-hagrid.js --split $s --aspect 0.75 --json > $OUT/$v.$s.json
done; done
node lab/m3-candidate/table.mjs $OUT
