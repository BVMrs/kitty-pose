# custom-pics: do the "pick your own picture" uploads survive, and what do they cost?

## Question
Settings lets the user replace any of the 22 meme photos (`#pics` change handler -> `picSet` in app.js). The file is
stored raw in IndexedDB. Two things were unchecked: (1) what the user sees when the write fails (quota), (2) what an
unbounded 12-48 MP phone photo costs.

## Method
`lab/custom-pics/run.mjs` extracts the real `custom`/`picSet`/`picsLoad` source from app.js and runs it in a `vm` against a
fake IndexedDB. The fake commits `put` asynchronously, as the spec does, and aborts the transaction with
`QuotaExceededError` when a byte quota is exceeded. Run: `node lab/custom-pics/run.mjs`.
Limits: the fake follows the spec, not Safari. Real quota behaviour, and whether Safari stores a `File` by reference or by
copy, are unverified (no browser here).

## Results
| scenario | picked | UI shows this session | survive reload |
|---|---|---|---|
| 10 x 3 MB, quota 100 MB | 10 | 10 | 10 |
| 10 x 3 MB, quota 20 MB | 10 | 10 | **6** |
| quota 0 | 2 | 2 | **0** |

- `picSet` neither waits for the transaction to complete nor listens for `error` or `abort`. It registers the object URL
  and returns. The picture appears, nothing says it was not saved, and it disappears on the next launch.
- If `indexedDB.open` fails, `db` resolves to `null` and `picSet` returns before the `custom[id]` assignment. Nothing
  appears and nothing is reported, which is the opposite failure. I did not run this case; it follows from reading the code.
- Size: the file is stored unresized. If all 22 memes get a phone JPEG, that is about 77 MB (12 MP) to 198 MB (48 MP),
  assuming 3.5 and 9 MB per photo. Decoded RGBA is 48 MB per 12 MP and 192 MB per 48 MP image. `render()` puts the
  full-size file in an `<img>`, and `snap()` decodes it fully, then uses 1.5-6 % of its pixels (1080x675 band).
  Whether the 48 MP case fails on an older iPhone is a browser question; this is only the arithmetic.
- Persistence: `keepOffline` asks for persistent storage, but it is not granted on every browser (Firefox is skipped) and
  is not guaranteed. A silent write failure is worst exactly where storage is tightest.

## What the planner should do next
1. Make `picSet` resolve only on `tx.oncomplete` and reject on `onerror`/`onabort`. On failure, revoke the URL, skip
   `custom[id]` and show a line such as "couldn't save, storage is full" in `#introErr`/status.
2. Downscale on pick: draw to a canvas capped at about 1080x675 x 2 (cover) and store a ~200 KB JPEG. That caps
   IDB use at about 5 MB for all 22 and decoding at a few MB. It also strips EXIF/GPS from the user's photo, which fits the
   "never leave the phone" promise when the user shares the snap. (Canvas re-encode drops metadata; the snap already
   re-encodes, so only the stored copy is affected.)
3. Test: a unit test with a fake IDB, like this one, that asserts "UI state == persisted state" after a quota abort. It
   needs a browser only for the real-quota number.
Follow-up filed in `.agent-work/followups.json`.
