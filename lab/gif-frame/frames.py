# usage: python3 -I lab/gif-frame/frames.py assets/laugh-point.gif
import sys, numpy as np
from PIL import Image
im = Image.open(sys.argv[1]); fr = []
for i in range(im.n_frames):
    im.seek(i); fr.append(np.array(im.convert('RGB'), float))
mu = np.mean(fr, 0)
print('size', im.size, 'frames', len(fr))
print('mean abs diff of each frame to frame 0:', [round(float(np.abs(f - fr[0]).mean()), 2) for f in fr])
print('distance to mean frame:', [round(float(np.abs(f - mu).mean()), 2) for f in fr])
