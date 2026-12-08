"""Walk JPEG/GIF segments of assets/ and report every non-pixel byte: EXIF/XMP/COM/APPn/ICC, trailing data."""
import sys, struct, os, re
d = sys.argv[1]
tot_meta = 0
for f in sorted(os.listdir(d)):
    b = open(os.path.join(d, f), 'rb').read()
    segs = []
    if b[:2] == b'\xff\xd8':
        i = 2
        while i < len(b):
            if b[i] != 0xFF: break
            m = b[i+1]
            if m == 0xDA:
                # scan data until EOI
                e = b.rfind(b'\xff\xd9')
                trail = len(b) - (e + 2)
                if trail: segs.append(('TRAILING', trail, b[e+2:e+40]))
                break
            L = struct.unpack('>H', b[i+2:i+4])[0]
            body = b[i+4:i+2+L]
            if 0xE0 <= m <= 0xEF or m == 0xFE:
                segs.append(('APP%d' % (m-0xE0) if m != 0xFE else 'COM', L+2, body[:60]))
            i += 2 + L
    elif b[:3] == b'GIF':
        i = 13
        if b[10] & 0x80: i += 3 * 2 ** ((b[10] & 7) + 1)
        def skip(i):
            while b[i]: i += b[i] + 1
            return i + 1
        while b[i] != 0x3B:
            if b[i] == 0x21:
                lab = b[i+1]; j = i + 2; data = b''
                while b[j]: data += b[j+1:j+1+b[j]]; j += b[j] + 1
                if lab in (0xFE, 0x01) or (lab == 0xFF and not data.startswith(b'NETSCAPE')):
                    segs.append(('GIFEXT%02x' % lab, len(data), data[:40]))
                i = j + 1
            else:
                f = b[i+9]; i += 10
                if f & 0x80: i += 3 * 2 ** ((f & 7) + 1)
                i = skip(i + 1)
    meta = sum(s[1] for s in segs if s[0] not in ('APP0',))
    tot_meta += meta
    print(f, len(b), [(s[0], s[1], s[2][:30]) for s in segs])
print('non-JFIF metadata bytes total', tot_meta)
