Implements decision D-29 (charter question 1, #97): Option A, regression gate now, target later. The owner didn't answer within 48 h, so the stated default applied.

- `demo/thresholds.json`: `decided: true`, with the owner-decision note. It holds the re-measured baseline: per-class recall (palm and stop separately), false-trigger rate on distinct classes and on `no_gesture`, and the tolerances (0.01 recall, 0.005 false triggers). The M3 targets are recorded in the file.
- `demo/eval-hagrid.js --check [FILE]`: exits 1 on a regression, 0 at the baseline.
- `docs/DECISIONS.md` records D-29. The demo docs mention `--check`.
- Test: `checkThresholds` passes at the baseline and fails on a recall drop or a false-trigger rise.

Verified:
- `--check` exits 0 on the real HaGRIDv2 data.
- Against a file with shaka raised to 0.7 it exits 1.
- `npm test`: 68 pass.
- `demo/acceptance.sh`: AC-3 now PASS.
- The issue's Verify command exits 0.

The baseline assumes square images. Once the image aspect is handled, re-measure and update the values in `demo/thresholds.json`.
