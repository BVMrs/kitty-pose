# Usage: python3 -I measure.py Anton.ttf   (font fetched from fonts.gstatic.com, not committed)
# Caption widths: shared meme (120px, maxWidth W-60 => canvas squeezes glyphs) and live view (44px, +.02em, wraps).
import re, sys, json
from fontTools.ttLib import TTFont
f = TTFont(sys.argv[1]); cmap = f.getBestCmap(); hmtx = f["hmtx"]; upm = f["head"].unitsPerEm
src = open("memes.js", encoding="utf8").read()
caps = re.findall(r'id: "([^"]+)".*?caption: "((?:[^"\\]|\\.)*)"', src)
def width(s, px, ls=0.0):
    w = 0; miss = []
    for ch in s:
        g = cmap.get(ord(ch))
        if g is None: miss.append(ch); w += px  # emoji fallback: assume 1em wide (Apple Color Emoji ~1.2em)
        else: w += hmtx[g][0] * px / upm
        w += ls * px
    return w, miss
print("id,caption,w120,squeeze@1080,live44,fits@320,fits@360,fits@390,missing")
for i, c in caps:
    c = json.loads('"%s"' % c).upper()
    w120, miss = width(c, 120)
    sq = min(1.0, (1080 - 60) / (w120 + 14))  # stroke adds ~14 px
    wl, _ = width(c, 44, 0.02)
    wl += 4  # text-stroke 2px each side
    # caption box is full width of the .cam view (left:0,right:0); viewport widths 320/360/390
    print(f"{i},{c},{w120:.0f},{sq:.2f},{wl:.0f},{wl<=320},{wl<=360},{wl<=390},{''.join(miss)}")
