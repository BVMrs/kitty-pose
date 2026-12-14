#!/usr/bin/env bash
# Tree-level mutants of the AC-4 rule, judged by (a) the three greps copied verbatim from demo/acceptance.sh and
# (b) the prototypes closure.mjs + canary.mjs. want=FAIL: a real violation; want=PASS: legitimate code.
# usage: bash lab/ac4-check/run.sh   (from anywhere)
H="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$H/../.." && pwd)"
grep_ac4() { # $1 = tree; prints FAIL/PASS like the AC-4 block minus npm test
  ( cd "$1"; bad=""
    grep -Eq 'import \{[^}]*\bhandFeatures\b[^}]*\} from "\.\./memes\.js"' demo/eval-hagrid.js || bad=1
    grep -nE '(function|const|let) +(handFeatures|fingerState)\b' demo/*.js demo/*.mjs >/dev/null 2>&1 && bad=1
    grep -nE "[\"'\`(=]\.{0,2}/?demo/" index.html app.js sw.js >/dev/null 2>&1 && bad=1
    [ -z "$bad" ] && echo PASS || echo FAIL ); }
proto() { node "$H/closure.mjs" "$1" >/dev/null 2>&1 && node "$H/canary.mjs" "$1" >/dev/null 2>&1 && echo PASS || echo FAIL; }
mk() { rm -rf "$W"; mkdir -p "$W"; ( cd "$REPO" && git ls-files demo memes.js cats.js crop.js app.js sw.js index.html | tar cf - -T - ) | tar xf - -C "$W"; }
W="$(mktemp -d)/t"; trap 'rm -rf "$(dirname "$W")"' EXIT
IMP='import { handFeatures } from "../memes.js";'
e() { sed -i "$1" "$W/demo/eval-hagrid.js"; }
printf '%-5s %-6s %-6s %s\n' want grep proto mutant
run() { want=$1; name=$2; shift 2; mk; "$@"; printf '%-5s %-6s %-6s %s\n' "$want" "$(grep_ac4 "$W")" "$(proto "$W")" "$name"; }
run PASS "baseline (real tree)" true
run PASS "eval import with single quotes" e "s#$IMP#import { handFeatures } from '../memes.js';#"
run PASS "eval import split over 3 lines (Prettier)" e "s#$IMP#import {\n  handFeatures,\n} from \"../memes.js\";#"
run PASS "eval import 'as hf' alias" e "s#$IMP#import { handFeatures as hf } from \"../memes.js\"; const handFeatures_ = hf;#; s#handFeatures(\[hand\]#hf([hand]#"
run PASS "eval uses import * as M" e "s#$IMP#import * as M from \"../memes.js\"; const { handFeatures } = M;#"
run PASS "app.js comment mentions demo/x" sed -i '1i // see demo/face-dump.mjs' "$W/app.js"
run FAIL "app.js imports ./demo/x.js" sed -i '1i import "./demo/x.js";' "$W/app.js"
run FAIL "app.js fetches \`\${root}/demo/x\`" sed -i '1i const u = `${root}/demo/x.json`;' "$W/app.js"
run FAIL "app.js dynamic import split ./de+mo/" sed -i '1i import("./de" + "mo/x.js");' "$W/app.js"
run FAIL "cats.js imports ./demo/x.js (transitive)" sed -i '1i import "./demo/x.js";' "$W/cats.js"
run FAIL "crop.js imports ./demo/x.js (transitive)" sed -i '1i import "./demo/x.js";' "$W/crop.js"
run FAIL "sw.js SHELL gets ./demo/face-clips.json" sed -i 's#"index.html", #"index.html", "demo/face-clips.json", #' "$W/sw.js"
run FAIL "index.html <script src=demo/x.js>" sed -i 's#</body>#<script src=demo/x.js></script></body>#' "$W/index.html"
run FAIL "eval imports ../vendor/memes.js (stale copy)" bash -c "mkdir -p $W/vendor && cp $W/memes.js $W/vendor/memes.js && sed -i 's#$IMP#import { handFeatures } from \"../vendor/memes.js\";#' $W/demo/eval-hagrid.js"
run FAIL "eval keeps import but predicts with own rules (renamed)" e 's#const f = handFeatures(\[hand\], null);#const f = { fist: 1 }; void handFeatures;#'
run FAIL "eval predicts with own rules, import dropped" e "s#$IMP#var hf = () => ({ fist: 1 }); var handFeatures = hf;#"
run FAIL "eval with copied rules under another name (no import)" e "s#$IMP#const feats = () => ({ fist: 1 }); const handFeatures = feats;#"
