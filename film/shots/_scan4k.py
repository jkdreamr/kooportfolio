from PIL import Image
import numpy as np, glob, json
fs=sorted(glob.glob('v5tmp_2160/*.png')); N=len(fs)
ap=sorted(glob.glob('approved_540/*.png'))
d=[0]; lum=[]; sd=[]; md=[]; prev=None
for i,f in enumerate(fs):
    im=Image.open(f).convert('RGB'); assert im.size==(3840,2160),f
    a=np.asarray(im).astype(np.int16)
    lum.append(float(a.mean())); sd.append(float(a.std()))
    if prev is not None: d.append(float(np.abs(a-prev).mean()))
    prev=a
    s=np.asarray(im.resize((960,540),Image.LANCZOS)).astype(float)
    md.append(float(np.abs(s-np.asarray(Image.open(ap[i]).convert('RGB')).astype(float)).mean()))
d=np.array(d); lum=np.array(lum); sd=np.array(sd); md=np.array(md)
json.dump(dict(d=d.tolist(),lum=lum.tolist(),sd=sd.tolist(),md=md.tolist()),open('v3/scan4k.json','w'))
out=[f'4K scan, 3840x2160 assembled frames: {N} (approved low-res frames: {len(ap)})']
out.append('duplicates/near-static (diff<0.3): '+str([i for i in range(1,N) if d[i]<0.3]))
sp=[]
for i in range(1,N):
    w=d[max(1,i-8):i+9]
    if d[i]>3.5*np.median(w): sp.append((i,round(float(d[i]),1),round(float(np.median(w)),1)))
out.append('over 3.5x local median (frame, diff, median): '+str(sp))
out.append('flat frames (std<6): '+str([i for i in range(N) if sd[i]<6]))
out.append('luma steps >10: '+str([(i,round(float(lum[i]-lum[i-1]),1)) for i in range(1,N) if abs(lum[i]-lum[i-1])>10]))
for n,(a,b) in {'c2':(0,70),'t1':(70,140),'b3':(140,190),'ci':(190,232),'br':(232,288),'g1':(288,322),'kh':(322,447)}.items(): out.append(f'{n} {a}-{b-1} mean luma {lum[a:b].mean():.0f} min diff {d[max(1,a):b].min():.2f} max diff {d[max(1,a):b].max():.1f} | vs approved: mean {md[a:b].mean():.2f} max {md[a:b].max():.2f}')
for j in (190,232,288,322): out.append(f'join {j}: luma {lum[j-3:j+3].round(1).tolist()} diff {d[j-3:j+3].round(1).tolist()}')
open('v3/reveal_2160p_scan.txt','w').write('\n'.join(out)); print('\n'.join(out))
o=['4K downscaled to 960x540 (Lanczos) vs approved low-res frames, mean abs difference per frame (0-255)',f'frames over 4.0: '+str([(i,round(float(md[i]),2)) for i in range(N) if md[i]>4]),'all frames:']+[f'{i} {md[i]:.2f}' for i in range(N)]
open('v3/reveal_2160p_vs_approved.txt','w').write('\n'.join(o)); print(o[1])
