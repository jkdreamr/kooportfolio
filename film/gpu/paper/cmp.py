import sys, numpy as np, json
from PIL import Image
src, n0, n1 = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
ld=lambda p: np.asarray(Image.open(p).convert('RGB').resize((960,540), Image.BOX)).astype(np.float32)
o=[]
for i in range(n0,n1):
    d=np.abs(ld(src%i)-ld('ref/%04d.png'%i)); b=d.mean(2).reshape(10,54,10,96).mean((1,3)); by,bx=np.unravel_index(b.argmax(),b.shape)
    o.append((i,round(float(d.mean()),2),round(float(b.max()),1),(int(bx),int(by))))
print('mean',round(float(np.mean([x[1] for x in o])),3),'over4',[x for x in o if x[1]>4])
print('worst blocks',sorted(o,key=lambda x:-x[2])[:14])
json.dump(o,open(sys.argv[4],'w'))
