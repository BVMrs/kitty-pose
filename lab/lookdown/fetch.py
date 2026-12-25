#!/usr/bin/env python3
"""Range-fetch only the frontal-head images needed from the Columbia Gaze zip (2.38 GB) into OUTDIR.
usage: python3 -I fetch.py OUTDIR     (data: non-commercial use only; never commit it)"""
import io, os, re, sys, zipfile, urllib.request, hashlib
URL = "https://ceal.cs.columbia.edu/static/materials/columbiagaze/columbia_gaze_data_set.zip"

class Remote(io.RawIOBase):
    def __init__(s):
        r = urllib.request.urlopen(urllib.request.Request(URL, method="HEAD"), timeout=60)
        s.size, s.pos, s.buf, s.at, s.got = int(r.headers["content-length"]), 0, b"", 0, 0
    def readable(s): return True
    def seekable(s): return True
    def tell(s): return s.pos
    def seek(s, o, w=0):
        s.pos = o if w == 0 else (s.pos + o if w == 1 else s.size + o); return s.pos
    def read(s, n=-1):
        if n < 0: n = s.size - s.pos
        if n == 0 or s.pos >= s.size: return b""
        if not (s.at <= s.pos and s.pos + n <= s.at + len(s.buf)):
            end = min(s.size, s.pos + max(n, 1 << 16)) - 1
            q = urllib.request.Request(URL, headers={"Range": f"bytes={s.pos}-{end}"})
            r = urllib.request.urlopen(q, timeout=120)
            assert r.status == 206
            s.buf, s.at = r.read(), s.pos; s.got += len(s.buf)
        out = s.buf[s.pos - s.at:s.pos - s.at + n]; s.pos += len(out); return out

out = sys.argv[1]; os.makedirs(out, exist_ok=True)
f = Remote(); z = zipfile.ZipFile(f)
want = re.compile(r"(\d{4})_2m_0P_(-?\d+)V_(-?\d+)H\.jpg$")
names = []
for i in z.infolist():
    m = want.search(i.filename)
    # looking down/level/up straight ahead, plus the widest sideways glance at each height
    if m and int(m[3]) in (0, -15, 15): names.append((i, m.group(0)))
print(len(names), "images,", sum(i.compress_size for i, _ in names) // 10**6, "MB")
for i, base in names:
    p = os.path.join(out, base)
    if not os.path.exists(p):
        data = z.read(i)
        with open(p, "wb") as fh: fh.write(data)
print("fetched bytes", f.got)
