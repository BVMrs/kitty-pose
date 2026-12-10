#!/usr/bin/env bash
# Mutation test of demo/acceptance.sh: apply one defect to a detached worktree, run the script, record PASS/FAIL per AC.
# Usage: bash lab/acceptance-mutants/run.sh   (needs the HaGRID cache; ~13 s per mutant)
set -u
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; W="$ROOT/.agent-work/accmut"
mkdir -p "$ROOT/.agent-work"; rm -rf "$W"; git -C "$ROOT" worktree prune
run() { # name, shell-snippet applied inside the worktree
  git -C "$ROOT" worktree add -q --detach "$W" HEAD
  ( cd "$W" && eval "$2" ) >/dev/null 2>&1
  res=$(cd "$W" && HAGRID_DIR="${MUT_HAGRID_DIR:-}" bash -c '[ -z "$HAGRID_DIR" ] && unset HAGRID_DIR; bash demo/acceptance.sh' 2>&1 | awk '{printf "%s:%s ",$2,$1}')
  printf '%-30s %s\n' "$1" "$res"
  git -C "$ROOT" worktree remove --force "$W"
}
run baseline                   ':'
run eval-prints-words-only     'echo "console.log(\"thumbsUp shaka fist pointing openPalm false\")" > demo/eval-hagrid.js'
run eval-check-ignored         'sed -i "s/process.exit(1)/process.exit(0)/g" demo/eval-hagrid.js'
run thresholds-all-zero        'sed -i -E "s/: 0\.[0-9]+/: 0/" demo/thresholds.json'
run thresholds-undecided       'sed -i "s/\"decided\": true/\"decided\": false/" demo/thresholds.json'
run thresholds-file-deleted    'rm demo/thresholds.json'
run fist-rule-broken           'sed -i "s/else if (curled === 4) out.fist = 1;/else if (curled === 5) out.fist = 1;/" memes.js'
run thumb-height-plus-10pct    'sed -i "s/s.size \* 0.35/s.size * 0.385/" memes.js'
run thumb-height-plus-30pct    'sed -i "s/s.size \* 0.35/s.size * 0.455/" memes.js'
run docs-words-in-comment-only 'printf "<!-- node demo/fetch-hagrid.mjs node demo/eval-hagrid.js HaGRID Kapitanov -->\n" > docs/DEMO.md'
run app-js-changed             'echo "// x" >> app.js'
run asset-changed              'f=$(ls assets/* | head -1); echo x >> "$f"'
run sw-shell-broken            'sed -i "0,/memes.js/s//nope.js/" sw.js'
