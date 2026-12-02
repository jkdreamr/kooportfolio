# music_bed.wav + ksig_4bar.wav -> music_full.wav (float). House level matched to Night Owl's first drop (integrated loudness of the open half).
import soundfile as sf, numpy as np, pyloudnorm as pyln
BAR=1.8603524919602944
b,sr=sf.read('music_bed.wav'); k,_=sf.read('ksig_4bar.wav'); M=pyln.Meter(sr)
ref=M.integrated_loudness(b[int(20*BAR*sr):int(28*BAR*sr)]); kin=M.integrated_loudness(k[len(k)//2:])
g=10**((ref-kin)/20); a=int(round(28*BAR*sr)); b[a:a+len(k)]+=k*g
print('bed LUFS',round(ref,1),'house LUFS',round(kin,1),'gain',round(g,2),'peak',round(float(abs(b).max()),3))
sf.write('music_full.wav',b,sr,subtype='FLOAT')
sf.write('ksig_transition.wav',b[int(24*BAR*sr):int(36*BAR*sr)]/max(1,abs(b).max()),sr)
