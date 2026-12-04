# blurred rip keys: the 1/32-speed takes (k0c,k1c) re-timed onto the 1x take (k0n) by best match, then 16 sub-frames over half a frame averaged in linear light
import cv2,numpy as np,os
# SRC (default .): where the takes to average live, e.g. the 4K k0c/k1c; the timing map always comes from the takes in the cwd, so a master keeps the low-res cut's map
SRC=os.environ.get('SRC','.'); NOUT=int(os.environ.get('NOUT',50))
lin=lambda v: np.where(v<=0.04045,v/12.92,((v+0.055)/1.055)**2.4)
enc=lambda v: np.where(v<=0.0031308,v*12.92,1.055*np.maximum(v,1e-9)**(1/2.4)-0.055)
sm=lambda p: cv2.resize(cv2.imread(p),(240,135)).astype(np.float32)
NS=1600; S=[sm(f'k0c/f{j:06d}.png') for j in range(NS)]
m=[0]
for i in range(1,50):
    a=sm(f'k0n/f{i:06d}.png'); lo=m[-1]; c=range(lo,min(NS,lo+96)); m.append(min(c,key=lambda j: np.abs(S[j]-a).mean()))
m.append(min(NS-1,2*m[-1]-m[-2])); print(m)
for k in ('k0','k1'):
    os.makedirs(f'{SRC}/{k}mc',exist_ok=True)
    for i in range(NOUT):
        js=sorted({min(NS-1,int(round(m[i]+(m[i+1]-m[i])*0.5*s/16))) for s in range(16)}); acc=0
        for j in js: acc=acc+lin(cv2.imread(f'{SRC}/{k}c/f{j:06d}.png').astype(np.float32)/255)
        cv2.imwrite(f'{SRC}/{k}mc/f{i:06d}.png',(np.clip(enc(acc/len(js)),0,1)*255+.5).astype(np.uint8))
