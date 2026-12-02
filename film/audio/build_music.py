# Film music: "Night Owl" (Broke For Free, CC BY 3.0) cut to the timeline grid, with "In Search Of Sunset" (1000 Handz, CC BY 4.0)
# DJ-blended in for the Ksig section (film bars 28-32). Inputs: nightowl.wav, ksig_src.wav (48 kHz). Output: music_full.wav (float).
import soundfile as sf, numpy as np, scipy.signal as ss, subprocess, pyloudnorm as pyln
BEAT=0.4650881229900736; BAR=4*BEAT; OFF=0.0395889
H_START=73.928; H_BPM=130.06          # house: source time of the bar that lands on film bar 28, native tempo
y,sr=sf.read('nightowl.wav')
src=lambda b: int(round((OFF+(b-1)*BAR)*sr)); film=lambda b: int(round(b*BAR*sr)); X=int(0.03*sr)
N=film(56)+int(6*sr); out=np.zeros((N,2))

def sweep(x, t0, hp=None, lp=None):
    """Time-varying filter. hp/lp: lists of (film bar, cutoff Hz), log-interpolated. t0: film sample of x[0]."""
    f,t,Z=ss.stft(x.T,fs=sr,nperseg=2048,noverlap=1536); bars=(t0/sr+t)/BAR; m=np.ones((len(f),len(t)))
    for pts,sign in ((hp,1),(lp,-1)):
        if not pts: continue
        fc=np.exp(np.interp(bars,[p[0] for p in pts],np.log([p[1] for p in pts])))
        m*=1/(1+(fc[None,:]/np.maximum(f[:,None],1))**(4*sign))**0.5 if sign==1 else 1/(1+(f[:,None]/fc[None,:])**4)**0.5
    _,o=ss.istft(Z*m[None],fs=sr,nperseg=2048,noverlap=1536); o=o.T
    return np.pad(o,((0,max(0,len(x)-len(o))),(0,0)))[:len(x)]
def gain(n, t0, pts):   # pts: (film bar, dB); -90 = silent
    b=(t0+np.arange(n))/sr/BAR; return (10**(np.interp(b,[p[0] for p in pts],[p[1] for p in pts])/20))[:,None]
def place(fb, sb0, sb1, fin=X, fout=X, hp=None, lp=None, g=None):
    s=y[src(sb0):min(src(sb1)+fout,len(y))].copy(); a=film(fb)
    if hp or lp: s=sweep(s,a,hp,lp)
    if g: s*=gain(len(s),a,g)
    if fin: s[:fin]*=np.linspace(0,1,fin)[:,None]
    if fout: s[-fout:]*=np.linspace(1,0,fout)[:,None]
    out[a:a+len(s)]+=s

place(0,5,9,fin=int(0.4*sr))
place(4,21,33)
place(16,33,43)
# outgoing deck: Night Owl loses its bass on the Ksig downbeat and is gone a bar and a half later
place(26,43,47, hp=[(26,20),(27.75,20),(28,350),(29.5,900)], g=[(26,0),(28,0),(28.02,-3),(29.5,-40),(30,-90)])
# incoming deck for the drop: Night Owl's kick and bass section sneaks back under the house track, bass swap at bar 31
place(30,79,81, hp=[(30,500),(30.85,300),(30.96,20)], g=[(30,-30),(30.97,-5),(30.99,0),(32,0)], fout=96)
place(32,81,106,fin=96,fout=int(0.5*sr))
ref=pyln.Meter(sr).integrated_loudness(out[film(20):film(28)])

# house deck: film bars 26 to 32.5
def phase(m,t0,per,n):
    sos=ss.butter(4,[40,110],'band',fs=sr,output='sos'); e=np.abs(ss.sosfilt(sos,m)); h=48
    e=e[:len(e)//h*h].reshape(-1,h).mean(1); fs=sr/h; d=np.maximum(0,np.diff(e,prepend=e[0]))
    sc=lambda ph: sum(d[int((t0+ph+k*per)*fs)-2:int((t0+ph+k*per)*fs)+6].sum() for k in range(n))
    phs=np.arange(-0.08,0.08,0.001); return phs[int(np.argmax([sc(p) for p in phs]))]
hs,_=sf.read('ksig_src.wav'); hbar=240/H_BPM
p=phase(hs.mean(1),H_START,60/H_BPM,16)-phase(out.mean(1),16*BAR,BEAT,40)
a=H_START+p-2*hbar-0.02
sf.write('_k.wav',hs[int(a*sr):int((a+7*hbar)*sr)],sr)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i','_k.wav','-af',f'atempo={129.008/H_BPM:.6f}','_ks.wav'],check=True)
k,_=sf.read('_ks.wav'); k=k[int(0.02*H_BPM/129.008*sr):][:film(32.5)-film(26)]; t0=film(26)
k*=10**((ref-pyln.Meter(sr).integrated_loudness(k[film(2):film(5)]))/20)
tail=k[film(5.75):film(6)].copy()     # last beat before the drop, reused as an echo
k=sweep(k,t0, hp=[(26,2500),(27,700),(27.85,350),(27.96,20),(30.9,20),(31,250),(32,3000)])
k*=gain(len(k),t0,[(26,-30),(27,-12),(27.97,-4),(27.99,0),(31,0),(32,-7),(32.001,-90)])
out[t0:t0+len(k)]+=k
e=sweep(tail,film(32),hp=[(32,1500),(33,1500)])
for i,db in ((0,-14),(1,-20),(2,-26)):   # three beat echoes over the drop
    s=film(32)+int(round(i*BEAT*sr)); out[s:s+len(e)]+=e*10**(db/20)*np.linspace(1,0,len(e))[:,None]
print('ref LUFS',round(ref,1),'house phase ms',round(p*1e3),'peak',round(float(abs(out).max()),3))
sf.write('music_full.wav',out,sr,subtype='FLOAT')
sf.write('ksig_transition.wav',out[film(24):film(36)]/max(1,abs(out).max()),sr)
