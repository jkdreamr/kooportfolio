# _korea_night_4k_cmp.py [-v] : downscale every finished 4K frame to 960x540 and compare with the approved low-res frame (mean abs diff /255)
import os,sys,json,numpy as np
from PIL import Image
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..","out")+"/"  # approved frames: film/out/v4/seq/s%04d.png, 4K: film/out/m4k/<shot> (neither in the repo)
J=127
m=[("x2",i,i) for i in range(J)]+[("j5",i,117+i) for i in range(J-117,220)]+[("j6",i,337+i) for i in range(166)]
C=R+"m4k/cmp4k.json"; done=json.load(open(C)) if os.path.exists(C) else {}
for s,i,f in m:
    p=f"{R}m4k/{s}/f{i:06d}.png"
    if str(f) in done or not os.path.exists(p) or (os.path.getmtime(p)>__import__('time').time()-20): continue
    x=np.asarray(Image.open(p).convert("RGB").resize((960,540),Image.BOX),float); y=np.asarray(Image.open(f"{R}v4/seq/s{f:04d}.png").convert("RGB"),float)
    d=np.abs(x-y); done[str(f)]=[round(float(d.mean()),2), round(float((d.max(axis=2)>24).mean()*100),2), round(float(x.mean()-y.mean()),2)]
json.dump(done,open(C,"w"))
k=sorted(int(a) for a in done); print("compared",len(k))
print("over 4:",[(f,done[str(f)]) for f in k if done[str(f)][0]>4])
print("all:", " ".join(f"{f}:{done[str(f)][0]}" for f in k) if "-v" in sys.argv else "")
