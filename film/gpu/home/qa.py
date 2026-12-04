import numpy as np, json, sys, os
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
D=os.path.expanduser('~/film-prod/home/'); A,B=288,656
def one(i):
    p=D+'h2_4k/f%06d.png'%i
    if not os.path.exists(p): return None
    im=Image.open(p).convert('RGB'); g=np.asarray(im.resize((960,540),Image.LANCZOS)).astype(np.float32)
    r=np.asarray(Image.open(D+'ref/%05d.png'%i).convert('RGB')).astype(np.float32); d=np.abs(g-r).mean(2)
    # 6x4 tile means to localise
    t=d[:540].reshape(4,135,6,160).mean((1,3))
    small=np.asarray(im.resize((480,270),Image.BILINEAR).convert('L')).astype(np.float32)
    return i,float(d.mean()),t.round(1).tolist(),small
if __name__=='__main__':
    with ProcessPoolExecutor(8) as ex: R=[x for x in ex.map(one,range(A,B)) if x]
    mad={i:m for i,m,_,_ in R}; over=[(i,round(m,2)) for i,m,_,_ in R if m>4]
    nd=[float(np.abs(R[k][3]-R[k-1][3]).mean()) for k in range(1,len(R))]
    dup=[R[k][0] for k in range(1,len(R)) if nd[k-1]<0.02]
    spikes=[(R[k][0],round(nd[k-1],2)) for k in range(2,len(R)-1) if nd[k-1]>3*max(nd[k-2],nd[k],0.3)]
    print('n',len(R),'mean %.3f max %.3f'%(np.mean(list(mad.values())),max(mad.values())),'over4',len(over)); print(over); print('dups',dup,'spikes',spikes)
    json.dump({'mad':mad,'over':over,'tiles':{i:t for i,m,t,_ in R if m>4},'dups':dup,'spikes':spikes},open(D+'deliver/qa.json','w'))
