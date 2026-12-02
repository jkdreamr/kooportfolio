#!/usr/bin/env bash
# Measure a render: loudness, true peak, stats, mono compatibility, spectrogram. Usage: ./analyze.sh out_dir
set -e
D=${1:-out}; W=$D/koo_premiere_B_master.wav
ffmpeg -hide_banner -nostats -i "$W" -af ebur128=peak=true -f null - 2>&1 | tail -14
ffmpeg -hide_banner -nostats -i "$W" -af astats=measure_overall=Peak_level+RMS_level+Crest_factor+Flat_factor+Number_of_NaNs:measure_perchannel=none -f null - 2>&1 | grep -E "Peak level|RMS level|Crest|Flat"
ffmpeg -hide_banner -loglevel error -y -i "$W" -lavfi "showspectrumpic=s=1800x700:legend=1:scale=log:fscale=log:start=20:stop=20000:gain=3" "$D/koo_premiere_B_spectrogram.png"
ffmpeg -hide_banner -loglevel error -y -i "$W" -codec:a libmp3lame -b:a 320k "$D/koo_premiere_B.mp3"
python3 - "$D" <<'PY'
import sys, numpy as np, soundfile as sf, scipy.signal as sg, pyloudnorm as pyln
d=sys.argv[1]; x,sr=sf.read(d+'/koo_premiere_B_master.wav')
m=x.mean(1); s=(x[:,0]-x[:,1])/2
lo=sg.sosfilt(sg.butter(4,120,'low',fs=sr,output='sos'),x,axis=0)
print('corr L/R full %.3f | below 120 Hz %.4f'%(np.corrcoef(x[:,0],x[:,1])[0,1], np.corrcoef(lo[:,0],lo[:,1])[0,1]))
M=pyln.Meter(sr); print('LUFS stereo %.2f | mono fold-down %.2f'%(M.integrated_loudness(x), M.integrated_loudness(np.stack([m,m],1))))
f,p=sg.welch(m,sr,nperseg=16384)
bands=[(20,60),(60,120),(120,250),(250,500),(500,1000),(1000,2000),(2000,4000),(4000,8000),(8000,16000)]
tot=p.sum()
print('band energy dB rel total: '+'  '.join('%d-%d:%.1f'%(a,b,10*np.log10(p[(f>=a)&(f<b)].sum()/tot)) for a,b in bands))
w=sr*3
print('3s RMS dBFS: '+' '.join('%.0f'%(20*np.log10(np.sqrt((x[i:i+w]**2).mean())+1e-9)) for i in range(0,len(x)-w+1,w)))
PY
