# usage: python3 -I headcrop.py PICKS.json RAWDIR OUTDIR : control, same people cropped to head (6 eye-distances wide, 3:4)
import json, sys, math, os
from PIL import Image
picks, raw, out = json.load(open(sys.argv[1])), sys.argv[2], sys.argv[3]; os.makedirs(out, exist_ok=True)
for n, x in enumerate(picks):
    k = x["kp"]; W = 6 * math.dist(k["1"], k["2"]); H = W / 0.75
    cx, cy = (k["1"][0] + k["2"][0]) / 2, (k["1"][1] + k["2"][1]) / 2 + 0.1 * H
    box = (round(cx - W/2), round(cy - H/2), round(cx + W/2), round(cy + H/2))
    c = Image.new("RGB", (box[2]-box[0], box[3]-box[1]), (128, 128, 128))
    c.paste(Image.open(os.path.join(raw, "%012d.jpg" % x["image"])).convert("RGB"), (-box[0], -box[1]))
    c.resize((720, 960), Image.LANCZOS).save(os.path.join(out, "%03d.jpg" % n), quality=92)
