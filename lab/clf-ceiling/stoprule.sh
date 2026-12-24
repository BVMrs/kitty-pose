# usage: sh stoprule.sh WORKDIR : try "openPalm = 4 fingers extended && thumb tip far from pinky base" in the REAL memes.js (M3 patch applied)
set -eu
W=$1; L=$(cd "$(dirname "$0")" && pwd)
OLD='s.ring && s.pinky && s.thumb) { out.openPalm = 1'
grep -qF "$OLD" "$W/memes.patched.mjs"
for v in or:.5 or:.6 or:.7 or:.8 only:.6 only:.7; do
  mode=${v%:*}; T=${v#*:}
  test="d(h[4], h[17]) > $T * s.size"
  [ $mode = or ] && test="(s.thumb || $test)"
  sed "s/s\.ring && s\.pinky && s\.thumb) { out\.openPalm = 1/s.ring \&\& s.pinky \&\& $(printf '%s' "$test" | sed 's/&/\\&/g')) { out.openPalm = 1/" "$W/memes.patched.mjs" > "$W/memes.$mode$T.mjs"
done
for split in val test model; do
  case $split in
    val) src=dir:$W/data/val/annotations/val ;;
    test) src=dir:$W/data/test/annotations/test ;;
    model) src="rows:$L/../dup-real/rows.json rows:$L/../../.agent-work/rows7.json rows:$L/../../.agent-work/m3pinky-rows.json" ;;
  esac
  for v in or.5 or.6 or.7 or.8 only.6 only.7; do
    # column q = the variant
    node "$L/extract.mjs" "$W/memes.master.mjs" "$W/memes.$v.mjs" "$W/sr-$split-$v.jsonl" $src
  done
done
