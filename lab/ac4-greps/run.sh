#!/usr/bin/env bash
# Runs the three AC-4 greps of demo/acceptance.sh (copied verbatim below) against hand-written variants.
# usage: bash lab/ac4-greps/run.sh   -> "hit|miss <grep> | <variant> | <line>"
ref() { grep -nE "[\"'\`(=]\.{0,2}/?demo/" "$1" >/dev/null; }
copy() { grep -nE '(function|const|let) +(handFeatures|fingerState)\b' "$1" >/dev/null; }
imp() { grep -Eq 'import \{[^}]*\bhandFeatures\b[^}]*\} from "\.\./memes\.js"' "$1"; }
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
t() { printf '%s\n' "$3" > "$T/f"; if "$1" "$T/f"; then r=hit; else r=miss; fi; echo "$r $1 | $2 | $3"; }
echo "== reference grep: every line below IS a load of demo/ (except the comment) and should be hit =="
t ref 'plain relative'        'import "./demo/x.js";'
t ref 'dotdot'                'import("../demo/x.js")'
t ref 'two levels up'         'import("../../demo/x.js")'
t ref 'absolute'              'fetch("/demo/x.json")'
t ref 'sw SHELL entry'        "  './demo/face-clips.json',"
t ref 'html src'              '<script src="demo/x.js"></script>'
t ref 'html src unquoted'     '<script src = demo/x.js></script>'
t ref 'concat base'           'const u = BASE + "demo/" + f;'
t ref 'concat split'          'import("./de" + "mo/x.js")'
t ref 'template var'          'fetch(`${root}/demo/x`)'
t ref 'new URL'               'new URL("demo/x.js", location)'
t ref 'no trailing slash'     'fetch("./demo")'
t ref 'link href'             '<link href="demo/x.css">'
t ref 'import map'            '{"imports":{"d":"/demo/x.js"}}'
t ref 'after colon unquoted'  'const p = {src: demo/x.js}'
t ref 'comment (benign)'      '// see demo/face-dump.mjs'
echo "== copy grep: every line below IS a copy of the rules and should be hit =="
t copy 'function'             'function handFeatures(h){}'
t copy 'const'                'const handFeatures = (h) => 1'
t copy 'export function'      'export function handFeatures(h){}'
t copy 'var'                  'var handFeatures = function(){}'
t copy 'async fn'             'async function fingerState(){}'
t copy 'object method'        'const o = { handFeatures(h){ } }'
t copy 'class method'         'class A { fingerState(h){} }'
t copy 'assign'               'exports.handFeatures = h => 1'
t copy 'renamed copy'         'function handFeaturesLocal(h){}'
t copy 'renamed 2'            'const feats = (h) => h.thumbOut && h.tipUp'
t copy 'tab separator'        $'const\thandFeatures=(h)=>1'
echo "== import grep: valid imports of the real rules; hit = accepted =="
while IFS= read -r l; do
  printf '%b\n' "$l" > "$T/f"; if imp "$T/f"; then r=accepted; else r=REJECTED; fi; echo "$r | $l"
done <<'EOS'
import { handFeatures } from "../memes.js";
import { handFeatures, MEMES } from "../memes.js";
import { handFeatures } from '../memes.js';
import {handFeatures} from "../memes.js"
import {\n  handFeatures,\n} from "../memes.js";
import { handFeatures as hf } from "../memes.js";
import * as M from "../memes.js"; const {handFeatures} = M;
const { handFeatures } = await import("../memes.js");
import { handFeatures } from "../memes.js?v=2";
import { handFeatures } from "../vendor/memes.js";
EOS
