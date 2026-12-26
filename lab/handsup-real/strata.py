# usage: python3 -I strata.py PICKS.json ROWS.json : detection by face size and upscaling in the 720x960 crop
import json, sys, math
picks, rows = json.load(open(sys.argv[1])), {r["file"][:3]: r for r in json.load(open(sys.argv[2]))}
d = []
for n, x in enumerate(picks):
    r, k = rows["%03d" % n], x["kp"]
    eye = math.dist(k["1"], k["2"]) * x["crop_scale"] / 720   # inter-ocular distance as a fraction of frame width
    d.append(dict(eye=eye, up=x["crop_scale"], face=bool(r["lm"]), h=len(r["hands"])))
def show(key, edges):
    for lo, hi in zip(edges, edges[1:]):
        g = [a for a in d if lo <= a[key] < hi]
        if g: print("%s %.2f-%.2f: n=%d face %d%% two-hands %d%%" % (key, lo, hi, len(g), 100*sum(a["face"] for a in g)/len(g), 100*sum(a["h"] >= 2 for a in g)/len(g)))
show("eye", [0, .06, .08, .10, .13, 1])
show("up", [0, 1.5, 2.5, 4, 99])
