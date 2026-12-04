#!/bin/bash
cd ~/repos/kooportfolio
export PATH=~/.nvm/versions/node/v24.22.2/bin:$PATH
R=~/film-prod/4k
while [ ! -f $R/keys.done ]; do sleep 20; done
for k in 0 1; do FILM_KEY=$k FILM_N=132 node film/harness/render-paper.mjs film/shots/rip.mjs --w 3840 --h 2160 --fps 30 --out $R/s$k > $R/s$k.log 2>&1; done
echo DONE > $R/site.done
