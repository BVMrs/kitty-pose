# usage: python3 -I select.py ANN.zip PICKS.json IMGDIR RAWDIR
# COCO 2017 people facing the camera with BOTH wrists above the eyes (keypoint annotations, no hand-picking).
# Each is cropped to a 3:4 selfie-like frame around head, shoulders and wrists (grey where outside the photo).
import json, sys, zipfile, os, random, urllib.request
from PIL import Image
zf, picks, out, raw = sys.argv[1:5]
NOSE, LE, RE, LS, RS, LW, RW = 0, 1, 2, 5, 6, 9, 10
found, funnel = [], {}
z = zipfile.ZipFile(zf)
for split in ("val2017", "train2017"):
    for a in json.load(z.open("annotations/person_keypoints_%s.json" % split))["annotations"]:
        k = a["keypoints"]; pt = lambda i: (k[3*i], k[3*i+1], k[3*i+2])
        if a["iscrowd"] or any(pt(i)[2] == 0 for i in (NOSE, LS, RS, LW, RW)) or pt(LE)[2] != 2 or pt(RE)[2] != 2: continue
        sw = pt(LS)[0] - pt(RS)[0]            # > 0 when the person faces the camera
        if sw < 60: continue
        funnel[split + " frontal"] = funnel.get(split + " frontal", 0) + 1
        eye = min(pt(LE)[1], pt(RE)[1])
        if not (pt(LW)[1] < eye and pt(RW)[1] < eye): continue
        funnel[split + " wrists above eyes"] = funnel.get(split + " wrists above eyes", 0) + 1
        found.append(dict(split=split, image=a["image_id"], ann=a["id"], sw=sw, kp={i: pt(i)[:2] for i in (NOSE, LE, RE, LS, RS, LW, RW)}))
found.sort(key=lambda x: x["ann"])
random.seed(1); sel = sorted(random.sample(found, min(200, len(found))), key=lambda x: x["ann"])
print(funnel, "selected", len(sel))
os.makedirs(out, exist_ok=True); os.makedirs(raw, exist_ok=True)
for n, x in enumerate(sel):
    p = os.path.join(raw, "%012d.jpg" % x["image"])
    if not os.path.exists(p):
        urllib.request.urlretrieve("http://images.cocodataset.org/%s/%012d.jpg" % (x["split"], x["image"]), p)
    im = Image.open(p).convert("RGB"); pts = x["kp"].values(); pad = 0.6 * x["sw"]
    x0, x1 = min(q[0] for q in pts) - pad, max(q[0] for q in pts) + pad
    y0, y1 = min(q[1] for q in pts) - pad, max(q[1] for q in pts) + pad
    w, h = x1 - x0, y1 - y0
    W, H = max(w, h * 0.75), max(h, w / 0.75)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    box = (round(cx - W/2), round(cy - H/2), round(cx + W/2), round(cy + H/2))
    canvas = Image.new("RGB", (box[2]-box[0], box[3]-box[1]), (128, 128, 128))
    canvas.paste(im, (-box[0], -box[1]))
    canvas.resize((720, 960), Image.LANCZOS).save(os.path.join(out, "%03d.jpg" % n), quality=92)
    x["crop_scale"] = 960 / canvas.height
json.dump(sel, open(picks, "w"))
