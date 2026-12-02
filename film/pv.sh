#!/bin/bash
# Preview one home shot at 960x540/30 and build its contact sheet: film/pv.sh h1
export PATH=~/.nvm/versions/node/v24.22.2/bin:$PATH
cd "$(dirname "$0")/.."
id=$1; out=film/out/pv/$id; rm -rf $out
node film/harness/render.mjs film/shots/$id.mjs --w 960 --h 540 --fps 30 --out $out 2>&1 | grep -v " s/frame" 
n=$(ls $out/*.png | wc -l)
ffmpeg -v error -y -framerate 30 -i $out/f%06d.png -vf "select='not(mod(n\,8))',scale=480:-1,tile=5x3" -frames:v 1 film/out/pv/$id.sheet.jpg
echo "$id frames=$n"
