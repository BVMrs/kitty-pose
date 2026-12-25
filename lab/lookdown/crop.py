#!/usr/bin/env python3
"""Central square crop (chin rest fixes the head) -> 720 px, laid out for lab/resting-face/run.mjs.
usage: python3 -I crop.py ZIPDIR IMGROOT"""
import os, re, sys
from PIL import Image
src, dst = sys.argv[1:]
for f in sorted(os.listdir(src)):
    m = re.match(r"(\d{4})_2m_0P_(-?\d+)V_(-?\d+)H\.jpg$", f)
    if not m: continue
    d = os.path.join(dst, f"V{m[2]}_H{m[3]}"); os.makedirs(d, exist_ok=True)
    im = Image.open(os.path.join(src, f)); im.draft("RGB", (1296, 864)); w, h = im.size
    im.crop(((w - h) // 2, 0, (w + h) // 2, h)).resize((720, 720), Image.LANCZOS).save(os.path.join(d, f"{m[1]}_a.jpg"), quality=92)
