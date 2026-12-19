# WCAG 2.3.1 / Harding-style proxy on assets/laugh-point.gif: per-frame mean relative luminance, and count of
# opposing-direction changes >=10% of max luminance (darker image < 0.80) within any 1 s window.
# Whole-frame mean is a *lower bound* of area flash (a flash must cover >=25% of a 10deg field), so also report per-quadrant.
import sys, numpy as np
from PIL import Image, ImageSequence
im = Image.open(sys.argv[1]); fr = []; dur = []
for f in ImageSequence.Iterator(im):
    a = np.asarray(f.convert("RGB"), float) / 255
    lin = np.where(a <= 0.03928, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    fr.append(0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]); dur.append(f.info.get("duration", 100))
print("frames", len(fr), "durations ms min/max/total", min(dur), max(dur), sum(dur), "size", fr[0].shape)
def flashes(series, t):
    # series: luminance per frame; count opposing transitions each with delta >=0.1 and darker <0.8 (WCAG general flash)
    ev = []  # (time, sign)
    for i in range(1, len(series)):
        d = series[i] - series[i - 1]
        if abs(d) >= 0.1 and min(series[i], series[i - 1]) < 0.8: ev.append((t[i], 1 if d > 0 else -1))
    # general flash = pair of opposing transitions
    fl = [ev[i][0] for i in range(1, len(ev)) if ev[i][1] != ev[i - 1][1]]
    best = max((sum(1 for u in fl if s <= u < s + 1000) for s in fl), default=0)
    return len(ev), len(fl), best
t = np.cumsum([0] + dur[:-1])
H, W = fr[0].shape
regions = {"whole": (slice(0, H), slice(0, W)), "TL": (slice(0, H // 2), slice(0, W // 2)), "TR": (slice(0, H // 2), slice(W // 2, W)),
           "BL": (slice(H // 2, H), slice(0, W // 2)), "BR": (slice(H // 2, H), slice(W // 2, W))}
for n, (ys, xs) in regions.items():
    s = [float(f[ys, xs].mean()) for f in fr]
    print(n.ljust(6), "meanL min/max %.3f/%.3f" % (min(s), max(s)), "max step %.3f" % max(abs(np.diff(s))), "transitions>=.1, flashes, max flashes/s:", flashes(s, t))
# pixel-fraction approach: fraction of pixels whose luminance jumps >=0.1 between consecutive frames
fr_ch = [float((abs(fr[i] - fr[i - 1]) >= 0.1).mean()) for i in range(1, len(fr))]
print("pixel fraction changing >=0.1 L between frames: max %.2f mean %.2f" % (max(fr_ch), np.mean(fr_ch)))
# also the loop seam
print("loop seam (last->first) mean L step %.3f" % abs(fr[-1].mean() - fr[0].mean()))
