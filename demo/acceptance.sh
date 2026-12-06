#!/usr/bin/env bash
# Checks the acceptance criteria of the current milestone (docs/CHARTER.md section 4, M1) by running them.
# One line per criterion: "PASS AC-n <description>" or "FAIL AC-n <description> (<why>)". Exit 0 only if all pass.
# Data cache: $AGENT_DATA (default ~/.cache/agent-data). Usage: bash demo/acceptance.sh
cd "$(dirname "$0")/.." || exit 2
DATA="${AGENT_DATA:-$HOME/.cache/agent-data}/kitty-pose"
export HAGRID_DIR="${HAGRID_DIR:-$DATA/hagrid-v2}"
OUT="$(mktemp -d)"; trap 'rm -rf "$OUT"' EXIT
fails=0
pass() { echo "PASS AC-$1 $2"; }
fail() { echo "FAIL AC-$1 $2 ($3)"; fails=$((fails + 1)); }
tail1() { tr '\n' ' ' < "$1" | tail -c 160; }

d1="demo/fetch-hagrid.mjs downloads the HaGRID test annotations outside the repo, checksum-pinned"
st0="$(git status --porcelain)"
if ! node demo/fetch-hagrid.mjs > "$OUT/fetch.log" 2>&1; then fail 1 "$d1" "fetch failed: $(tail1 "$OUT/fetch.log")"
elif [ "$(git status --porcelain)" != "$st0" ]; then fail 1 "$d1" "fetch changed git status"
else pass 1 "$d1"; fi

d2="node demo/eval-hagrid.js exits 0 and prints the 5 gestures plus the false-trigger rate"
if ! node demo/eval-hagrid.js > "$OUT/eval.log" 2>&1; then fail 2 "$d2" "exit non-zero: $(tail1 "$OUT/eval.log")"
else
  miss=""
  for g in thumbsUp shaka fist pointing openPalm; do grep -q "$g" "$OUT/eval.log" || miss="$miss $g"; done
  grep -qi "false" "$OUT/eval.log" || miss="$miss false-trigger"
  if [ -n "$miss" ]; then fail 2 "$d2" "output lacks:$miss"; else pass 2 "$d2"; fi
fi

d3="node demo/eval-hagrid.js --check exits non-zero below the agreed thresholds (and 0 at the baseline)"
if ! node demo/eval-hagrid.js --check > "$OUT/check.log" 2>&1; then
  # a real --check fails only on numbers; an unknown option is a missing feature
  if grep -q "unknown option" "$OUT/check.log"; then fail 3 "$d3" "--check not implemented"
  elif grep -q "thresholds not agreed" "$OUT/check.log"; then fail 3 "$d3" "thresholds not agreed (charter question 1)"
  else fail 3 "$d3" "below thresholds: $(tail1 "$OUT/check.log")"; fi
else pass 3 "$d3"; fi

d4="npm test passes and assets/ and app.js are unchanged against master"
base=""; for b in origin/master master; do git rev-parse -q --verify "$b" > /dev/null && { base=$b; break; }; done
if ! npm test > "$OUT/npm.log" 2>&1; then fail 4 "$d4" "npm test failed: $(tail1 "$OUT/npm.log")"
elif [ -z "$base" ]; then fail 4 "$d4" "no master ref to diff against"
elif [ -n "$(git diff --stat "$base" -- assets/ app.js)" ]; then fail 4 "$d4" "assets/ or app.js differ from $base"
else pass 4 "$d4"; fi

d5="docs/DEMO.md gives the eval commands and cites HaGRID"
if grep -q "node demo/fetch-hagrid.mjs" docs/DEMO.md && grep -q "node demo/eval-hagrid.js" docs/DEMO.md && grep -q "HaGRID" docs/DEMO.md \
  && grep -q "Kapitanov" docs/DEMO.md; then pass 5 "$d5"; else fail 5 "$d5" "commands or citation missing in docs/DEMO.md"; fi

[ "$fails" -eq 0 ]
