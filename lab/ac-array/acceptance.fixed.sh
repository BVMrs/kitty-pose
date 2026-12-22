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

d2="node demo/eval-hagrid.js --json exits 0, reads all 34 class files and gives finite numbers for the 5 gestures and the false-trigger rate"
if ! node demo/eval-hagrid.js --json > "$OUT/eval.json" 2> "$OUT/eval.err"; then fail 2 "$d2" "exit non-zero: $(tail1 "$OUT/eval.err")"
else
  why="$(node -e '
    const runs = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")), bad = [];
    if (!Array.isArray(runs) || !runs.length) bad.push("--json is not a non-empty array of runs");
    for (const r of Array.isArray(runs) ? runs : []) {
    if (r.files !== 34) bad.push(r.files + " class files");
    if (r.missing.length) bad.push("MISSING " + r.missing.join(","));
    for (const g of ["thumbsUp", "shaka", "fist", "pointing", "openPalm"]) {
      const s = r.gestures[g];
      if (!s || !(s.n > 0) || !Number.isFinite(s.recall) || !Number.isFinite(s.precision)) bad.push(g + " not finite");
    }
    if (!Number.isFinite(r.falseTrigger.rate)) bad.push("false-trigger rate not finite");
    }
    console.log(bad.join("; "));
  ' "$OUT/eval.json" 2>&1)"
  if [ -n "$why" ]; then fail 2 "$d2" "$why"; else pass 2 "$d2"; fi
fi

d3="node demo/eval-hagrid.js --check exits non-zero below the agreed thresholds (and 0 at the baseline)"
if ! node demo/eval-hagrid.js --check > "$OUT/check.log" 2>&1; then
  # a real --check fails only on numbers; an unknown option is a missing feature
  if grep -q "unknown option" "$OUT/check.log"; then fail 3 "$d3" "--check not implemented; thresholds not agreed (charter question 1)"
  else fail 3 "$d3" "below thresholds: $(tail1 "$OUT/check.log")"; fi
else pass 3 "$d3"; fi

d4="npm test passes, the eval scores handFeatures imported from ../memes.js, and nothing under demo/ is loaded by the app"
bad=""
grep -Eq 'import \{[^}]*\bhandFeatures\b[^}]*\} from "\.\./memes\.js"' demo/eval-hagrid.js || bad="$bad eval does not import handFeatures from ../memes.js;"
grep -nE '(function|const|let) +(handFeatures|fingerState)\b' demo/*.js demo/*.mjs > "$OUT/copy.log" 2>/dev/null && bad="$bad rules copied under demo/;"
grep -nE "[\"'\`(=]\.{0,2}/?demo/" index.html app.js sw.js > "$OUT/ref.log" 2>/dev/null && bad="$bad app files reference demo/: $(tail1 "$OUT/ref.log");"
if ! npm test > "$OUT/npm.log" 2>&1; then fail 4 "$d4" "npm test failed: $(tail1 "$OUT/npm.log")"
elif [ -n "$bad" ]; then fail 4 "$d4" "$bad"
else pass 4 "$d4"; fi

d5="docs/DEMO.md gives the eval commands and cites HaGRID; the sample table in docs/demos/hagrid-eval.md matches a run (3 decimals)"
if ! { grep -q "node demo/fetch-hagrid.mjs" docs/DEMO.md && grep -q "node demo/eval-hagrid.js" docs/DEMO.md && grep -q "HaGRID" docs/DEMO.md \
  && grep -q "Kapitanov" docs/DEMO.md; }; then fail 5 "$d5" "commands or citation missing in docs/DEMO.md"
elif [ ! -s "$OUT/eval.json" ]; then fail 5 "$d5" "no --json run to compare with (see AC-2)"
else
  why="$(node -e '
    const fs = require("fs"), runs = JSON.parse(fs.readFileSync(process.argv[1], "utf8")), bad = [], seen = new Set();
    if (runs.length !== 3) { console.log("need the 3-run aspect band (9:16, 1:1, 16:9): remove sizes.json or run the eval without --aspect"); process.exit(0); }
    for (const l of fs.readFileSync("docs/demos/hagrid-eval.md", "utf8").split("\n")) {
      const m = l.match(/^\|\s*(thumbsUp|shaka|fist|pointing|openPalm)\s*\|\s*\S+\s*\|\s*(\d+)\s*\|\s*(\d\.\d{3})\s*\|\s*(\d\.\d{3})\s*\|\s*(\d\.\d{3})\s*\|\s*$/);
      if (!m) continue;
      seen.add(m[1]);
      runs.forEach((r, i) => { const s = r.gestures[m[1]];
        if (+m[2] !== s.n) bad.push(m[1] + " n " + m[2] + " vs " + s.n);
        if (m[3 + i] !== s.recall.toFixed(3)) bad.push(m[1] + " recall[" + r.name + "] " + m[3 + i] + " vs " + s.recall.toFixed(3)); });
    }
    if (seen.size !== 5) bad.push("sample table has " + seen.size + " of 5 gesture rows");
    console.log(bad.join("; "));
  ' "$OUT/eval.json" 2>&1)"
  if [ -n "$why" ]; then fail 5 "$d5" "docs/demos/hagrid-eval.md differs from a run: $why"; else pass 5 "$d5"; fi
fi

echo "SKIP browser checks (demo/snap-check.mjs, demo/offline-check.mjs, privacy criterion): need a browser, not part of the default run"

[ "$fails" -eq 0 ]
