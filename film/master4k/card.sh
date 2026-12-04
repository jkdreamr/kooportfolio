#!/bin/bash
here=~/repos/kooportfolio/film/comp; RIP4=~/film-prod/4k; od=~/film-prod/4k/out; J=3
for ((j = 0; j < J; j++)); do
  OUTW=3840 F0=$((111 + 168 * j / J)) F1=$((111 + 168 * (j + 1) / J)) BALLDIR=$HOME/film-prod/spr4/f SUB=16 nice -n 10 python3 "$here/card2.py" "$od" \
    "$RIP4/cardA/f000000.png" "$RIP4/cardB/f000000.png" "$RIP4/cardD/f000000.png" "$RIP4/cardB/meta.json" "$HOME/film-prod/sprF" > $od/../card$j.log 2>&1 &
done; wait; echo CARD-DONE > $od/../card.done
