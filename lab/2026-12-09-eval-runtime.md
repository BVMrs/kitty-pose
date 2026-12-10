# eval-runtime: does the HaGRID eval fit "under a minute on a laptop", and where does it stop scaling?

## Question
Charter §2 promises the dataset run prints "in under a minute on a laptop with no GPU". The open demo-plan PR wants the same
eval on ~200k hands. Is the time true, how much memory does it need, and what breaks as the input grows?

## Method
`lab/eval-runtime/peak.mjs` runs `node demo/eval-hagrid.js --dir X` and samples RSS every 20 ms. `big.mjs` repeats a real class file
(`like.json`) under new keys to build bigger inputs. Node 22.22, 3 cores, cached HaGRID v2 test (594 MB, 29.7k mapped hands) and val (363 MB).
Single run each, so times are ±15 %.

## Results
| input | wall | peak RSS |
|---|---|---|
| test (34 files, 594 MB) | 5.6-6.5 s | 227 MB |
| val (363 MB) | 3.7 s | 181 MB |
| one class file, 267 MB (200k images) | 4.8 s | 885 MB |
| one class file, 468 MB (350k images) | 12.7 s | 1,473 MB |
| one class file > ~512 MB | not tested through the eval | see below |

1. The charter claim holds with ~10x margin: the whole test split takes 6 s (under 1 s of that is `handFeatures`; the rest is `JSON.parse`).
2. The eval reads and parses one class file at a time (`readFileSync` + `JSON.parse`, `demo/eval-hagrid.js:126`), so memory follows the
   largest file, about 3.3 to 3.6 bytes of RSS per file byte, not the dataset. `--max-old-space-size` 64 MB still passes on test (the biggest file is 27.6 MB);
   32 MB aborts with a V8 out-of-memory.
3. The hard ceiling is V8's string limit (~512 MB, 2^29-24 chars): my own generator died at it (`RangeError: Invalid string length`),
   and `readFileSync(..., "utf8")` has the same limit, so a class file over ~512 MB cannot be read (not run through the eval itself).
   HaGRID v2's train split is roughly 6x test per class (my estimate, train not fetched): ~110-170 MB per class file, so 3-5x under the limit, needing ~0.4-0.6 GB RSS. Train total ≈ 3.6 GB on disk, ~40 s.
4. Nothing here is a bug today; it is a limit to know before anyone points the eval at a bigger split or a merged file.

## What the planner should do next
- Charter wording can stay; add the measured figure ("about 6 s, 230 MB") to docs/DEMO.md when it is next edited.
- If the demo-plan PR (200k hands) fetches train, give the eval the one-line guard: catch `ERR_STRING_TOO_LONG` and name the file, and put "needs ~4 B of RAM per byte of the largest class file" in DEMO.md. No streaming parser is warranted.
- No GPU use. No follow-up filed: the finding is a note, not work.
