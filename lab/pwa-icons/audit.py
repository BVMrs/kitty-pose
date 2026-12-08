# usage: python3 -I audit.py icon.png ...   Decodes 8/16-bit RGBA PNGs (stdlib only); reports alpha and content radius.
import struct,zlib,sys,math
def load(f):
    d=open(f,'rb').read();p=8;idat=b''
    while p<len(d):
        n,t=struct.unpack('>I4s',d[p:p+8]);c=d[p+8:p+8+n]
        if t==b'IHDR':w,h,bd,ct=struct.unpack('>IIBB',c[:10])
        if t==b'IDAT':idat+=c
        p+=12+n
    assert ct==6
    bpp=8 if bd==16 else 4;raw=zlib.decompress(idat);st=w*bpp+1;prev=bytearray(w*bpp);rows=[]
    for y in range(h):
        ft=raw[y*st];r=bytearray(raw[y*st+1:(y+1)*st])
        for i in range(len(r)):
            a=r[i-bpp] if i>=bpp else 0;b=prev[i];c=prev[i-bpp] if i>=bpp else 0
            if ft==1:r[i]=(r[i]+a)&255
            elif ft==2:r[i]=(r[i]+b)&255
            elif ft==3:r[i]=(r[i]+(a+b)//2)&255
            elif ft==4:
                pp=a+b-c;pa,pb,pc=abs(pp-a),abs(pp-b),abs(pp-c)
                r[i]=(r[i]+(a if pa<=pb and pa<=pc else b if pb<=pc else c))&255
        rows.append(r);prev=r
    s=bpp//4
    px=lambda x,y:tuple(rows[y][x*bpp+k*s] for k in range(4))
    return w,h,bd,px
for f in sys.argv[1:]:
    w,h,bd,px=load(f);bg=px(w//2,h//10);tr=0;rmax=0;cat=0
    for y in range(h):
        for x in range(w):
            r,g,b,a=px(x,y)
            if a<255:tr+=1
            if a>128 and sum(abs(u-v) for u,v in zip((r,g,b),bg[:3]))>40:
                cat+=1;rmax=max(rmax,math.hypot(x+.5-w/2,y+.5-h/2)/w)
    print(f"{f}: {w}x{h} {bd}-bit, non-opaque px {100*tr/(w*h):.1f}%, cat pixels {100*cat/(w*h):.1f}%, farthest cat px at {rmax:.3f} of width from centre (maskable safe radius 0.400)")
