# Ksig source music: 4 bars of "In Search Of Sunset" by 1000 Handz (CC BY 4.0), stretched to the film tempo and phase-locked to Night Owl's kick.
# Bars 28-30 (outside the house) are heard through the wall (low-pass), opening up over the last beat before bar 30 (the door).
import soundfile as sf, numpy as np, scipy.signal as ss, subprocess
BEAT=0.4650881229900736; BAR=4*BEAT; START=73.928; NATIVE=130.06
def phase(m,sr,t0,per,n=16):
    sos=ss.butter(4,[40,110],'band',fs=sr,output='sos'); e=np.abs(ss.sosfilt(sos,m)); h=48
    e=e[:len(e)//h*h].reshape(-1,h).mean(1); fs=sr/h; d=np.maximum(0,np.diff(e,prepend=e[0]))
    sc=lambda ph: sum(d[int((t0+ph+k*per)*fs)-2:int((t0+ph+k*per)*fs)+6].sum() for k in range(n))
    phs=np.arange(-0.08,0.08,0.001); return phs[int(np.argmax([sc(p) for p in phs]))]
bed,sr=sf.read('music_bed.wav')
p_bed=phase(bed.mean(1),sr,16*BAR,BEAT,48)
src,sr2=sf.read('ksig_src.wav'); assert sr==sr2
p_src=phase(src.mean(1),sr,START,60/NATIVE,12)
print('kick phase ms: bed',round(p_bed*1e3),'house',round(p_src*1e3))
a=START+p_src-p_bed*(BEAT/(60/NATIVE))-0.02   # 20 ms pre-roll, trimmed after the stretch
sf.write('_k.wav',src[int(a*sr):int((a+8.2)*sr)],sr)
subprocess.run(['ffmpeg','-y','-loglevel','error','-i','_k.wav','-af',f'atempo={129.008/NATIVE:.6f}','_ks.wav'],check=True)
k,_=sf.read('_ks.wav'); pre=int(0.02*129.008/NATIVE*sr)
n=int(round(32*BAR*sr))-int(round(28*BAR*sr)); k=k[pre:pre+n]
# through-the-wall: crossfade from a 300 Hz low-passed copy to the full signal over the beat before the door
lp=ss.sosfilt(ss.butter(2,300,fs=sr,output='sos'),k,axis=0)*1.0
t=np.arange(n)/sr; w=np.clip((t-(2*BAR-BEAT))/BEAT,0,1)[:,None]**2
k=lp*(1-w)+k*w
f=int(0.004*sr); k[:f]*=np.linspace(0,1,f)[:,None]; k[-f:]*=np.linspace(1,0,f)[:,None]
sf.write('ksig_4bar.wav',k,sr)
