# usage: python3 -I build-y4m.py IMGDIR OUT.y4m OUT.json [PER_IMG_FRAMES] [FPS]
# Interleaves the HaGRID images (class dirs) in a fixed shuffled order into a 384x512 (3:4 portrait) camera frame
# (landscape photos letterboxed on mid-grey), PER_IMG_FRAMES identical frames each. A 16 px strip below the picture
# carries the image index as 12 black/white 16x16 blocks, so the page can tell which image a detection saw.
import sys, os, json, random, io
from PIL import Image
img, out, meta = sys.argv[1:4]
K = int(sys.argv[4]) if len(sys.argv) > 4 else 16
FPS = int(sys.argv[5]) if len(sys.argv) > 5 else 15
W, H, S = 384, 512, 16
items = [(c, f) for c in sorted(os.listdir(img)) for f in sorted(os.listdir(f"{img}/{c}"))]
random.Random(7).shuffle(items)
def yuv(im):
    ycc = im.convert("YCbCr"); y, cb, cr = ycc.split()
    cb = cb.resize((im.width // 2, im.height // 2), Image.BILINEAR); cr = cr.resize((im.width // 2, im.height // 2), Image.BILINEAR)
    return y.tobytes() + cb.tobytes() + cr.tobytes()
with open(out, "wb") as o:
    o.write(f"YUV4MPEG2 W{W} H{H+S} F{FPS}:1 Ip A1:1 C420jpeg\n".encode())
    rows = []
    for i, (c, f) in enumerate(items):
        im = Image.open(f"{img}/{c}/{f}").convert("RGB")
        sc = min(W / im.width, H / im.height); im = im.resize((round(im.width * sc), round(im.height * sc)), Image.LANCZOS)
        cv = Image.new("RGB", (W, H + S), (128, 128, 128)); cv.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
        for b in range(12):
            v = 255 if (i >> b) & 1 else 0
            cv.paste((v, v, v), (b * 16, H, b * 16 + 16, H + S))
        fr = b"FRAME\n" + yuv(cv)
        for _ in range(K): o.write(fr)
        rows.append({"i": i, "cls": c, "file": f, "orig": list(Image.open(f"{img}/{c}/{f}").size)})
json.dump({"fps": FPS, "K": K, "W": W, "H": H + S, "items": rows}, open(meta, "w"))
print(len(items), "images,", len(items) * K, "frames")
