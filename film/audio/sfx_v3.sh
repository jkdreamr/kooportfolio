#!/bin/bash
# sound design layer for the v3 ring-chain cut: a whoosh into every ring join, paper rip, site ambiences
set -e
A=/home/ubuntu/repos/kooportfolio/public/audio; O=/home/ubuntu/film-private/audio
J=(7.433 29.767 39.067 52.100 59.533 68.833 81.867 94.900)
# one whoosh: 0.75 s swell peaking at the join, short tail
ffmpeg -v error -y -f lavfi -i "anoisesrc=d=1.1:c=pink:r=48000:a=0.8" -af "highpass=f=250,lowpass=f=5000,volume='if(lt(t,0.75),pow(t/0.75,3),exp(-(t-0.75)*9))':eval=frame,aphaser=speed=0.7,pan=stereo|c0=c0|c1=c0" $O/whoosh.wav
# paper rip: bright noise burst 0.35 s
ffmpeg -v error -y -f lavfi -i "anoisesrc=d=0.5:c=white:r=48000:a=0.7" -af "highpass=f=1800,tremolo=f=38:d=0.8,volume='exp(-t*7)':eval=frame,pan=stereo|c0=c0|c1=c0" $O/rip.wav
in=(-i $O/music_with_ksig.wav -i $O/rip.wav); f="[1]adelay=450|450,volume=0.5[r];"; mix="[0][r]"; n=2
for t in "${J[@]}"; do ms=$(python3 -c "print(int(($t-0.75)*1000))"); in+=(-i $O/whoosh.wav); f+="[$n]adelay=$ms|$ms,volume=0.35[w$n];"; mix+="[w$n]"; n=$((n+1)); done
in+=(-i $A/birds.mp3 -i $A/water.mp3 -i $A/subway/approach.webm)
f+="[$n]atrim=0:6,afade=t=in:d=0.5,afade=t=out:st=5:d=1,adelay=8000|8000,volume=0.35,aformat=channel_layouts=stereo[b];"
f+="[$((n+1))]atrim=0:2.5,afade=t=in:d=0.2,afade=t=out:st=1.8:d=0.7,adelay=39100|39100,volume=0.4,aformat=channel_layouts=stereo[wa];"
f+="[$((n+2))]atrim=0:3.6,afade=t=in:d=0.2,afade=t=out:st=2.8:d=0.8,adelay=72500|72500,volume=0.5,aformat=channel_layouts=stereo[s];"
mix+="[b][wa][s]"; k=$((n+3))
f+="${mix}amix=inputs=$k:normalize=0:duration=first,volume=0.75,alimiter=limit=0.84[o]"
ffmpeg -v error -y "${in[@]}" -filter_complex "$f" -map "[o]" -ar 48000 $O/mix_v3.wav
