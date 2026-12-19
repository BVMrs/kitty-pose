# Mean relative luminance (sRGB->linear, Rec.709) of each meme photo as drawn (cover-fit to a square 256 px proxy), and the largest pairwise step.
import glob, itertools, numpy as np
from PIL import Image
L = {}
for p in sorted(glob.glob("../../assets/*.jpg") + glob.glob("../../assets/*.gif")):
    a = np.asarray(Image.open(p).convert("RGB").resize((128, 128)), float) / 255
    lin = np.where(a <= 0.03928, a / 12.92, ((a + 0.055) / 1.055) ** 2.4)
    y = 0.2126 * lin[..., 0] + 0.7152 * lin[..., 1] + 0.0722 * lin[..., 2]
    L[p.split("/")[-1]] = (float(y.mean()), float(np.percentile(y, 5)), float(np.percentile(y, 95)))
for k, v in sorted(L.items(), key=lambda kv: kv[1][0]): print(k.ljust(20), "meanL %.3f  p5 %.3f  p95 %.3f" % v)
pairs = sorted(((abs(L[a][0] - L[b][0]), a, b) for a, b in itertools.combinations(L, 2)), reverse=True)[:5]
print("largest mean-luminance steps (>=0.10 and darker<0.80 would count as a flash transition):")
for d, a, b in pairs: print("  %.3f  %s <-> %s" % (d, a, b))
print("pairs with step >= 0.10:", sum(1 for a, b in itertools.combinations(L, 2) if abs(L[a][0] - L[b][0]) >= 0.10), "of", len(list(itertools.combinations(L, 2))))
