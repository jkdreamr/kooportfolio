# Usage: compare_master.py <master frames dir> <approved 960x540 frames dir>; prints frame, MAD, pixels differing by >60, mean shift.
# Downscale each 4K master frame to 960x540 (area average) and compare with the approved low-res frame.
import numpy as np, sys
from PIL import Image
rows=[]
for i in range(279):
    a=np.asarray(Image.open('%s/%04d.png'%(sys.argv[1],i)).convert('RGB').resize((960,540),Image.BOX)).astype(np.float32)
    b=np.asarray(Image.open('%s/%04d.png'%(sys.argv[2],i)).convert('RGB')).astype(np.float32)
    d=np.abs(a-b); rows.append((i,d.mean(),int((d.max(2)>60).sum()),a.mean()-b.mean()))
    print(i,'%.2f'%d.mean(),rows[-1][2],'%.2f'%rows[-1][3],flush=True)
