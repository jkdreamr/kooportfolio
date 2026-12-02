# Night Owl film edit on the timeline grid. Output: music_bed.wav (48 kHz stereo), bars 28-32 left silent for the Ksig house track.
import soundfile as sf, numpy as np
y,sr=sf.read('nightowl.wav'); BEAT=0.4650881229900736; BAR=4*BEAT; OFF=0.0395889
src=lambda b: int(round((OFF+(b-1)*BAR)*sr))      # source sample of bar b (1-indexed)
film=lambda b: int(round(b*BAR*sr))               # film sample of film bar b (0-indexed)
X=int(0.03*sr)
out=np.zeros((film(56)+int(6*sr),2))
def place(fb, sb0, sb1, fin=X, fout=X, pre=0):
    s=y[src(sb0)-pre:min(src(sb1)+fout,len(y))].copy()
    if fin: s[:fin]*=np.linspace(0,1,fin)[:,None]
    if fout: s[-fout:]*=np.linspace(1,0,fout)[:,None]
    a=film(fb)-pre; out[a:a+len(s)]+=s
place(0,5,9,fin=int(0.4*sr))
place(4,21,33)          # crossfades into the tail of the previous part
place(16,33,45)
place(32,81,106,fin=96,fout=int(0.5*sr))
sf.write('music_bed.wav',out,sr)
print('len',len(out)/sr,'film end',56*BAR)
