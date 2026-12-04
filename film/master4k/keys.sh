#!/bin/bash
cd ~/repos/kooportfolio
export PATH=~/.nvm/versions/node/v24.22.2/bin:$PATH
R=~/film-prod/4k
FILM_CARD=hide FILM_KEY=0 FILM_RATE=0.03125 FILM_N=3200 node film/harness/render-paper.mjs film/shots/rip.mjs --w 3840 --h 2160 --fps 30 --out $R/k0c > $R/k0c.log 2>&1
FILM_CARD=hide FILM_KEY=1 FILM_RATE=0.03125 FILM_N=3200 node film/harness/render-paper.mjs film/shots/rip.mjs --w 3840 --h 2160 --fps 30 --out $R/k1c > $R/k1c.log 2>&1
for c in show:B hide:A dot:D; do FILM_CARD=${c%:*} FILM_KEY=1 FILM_N=4 node film/harness/render-paper.mjs film/shots/rip.mjs --w 5760 --h 3240 --fps 30 --out $R/card${c#*:} > $R/card${c#*:}.log 2>&1; done
echo DONE > $R/keys.done
