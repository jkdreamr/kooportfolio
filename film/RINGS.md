# Ring chain cut (v3). Supersedes the shot rows in timeline.mjs; bar grid and music are unchanged.

One motion, no ordinary cuts between sequences. Each sequence ENDS by flying into a round object until a flat colour fills the whole frame, and the next sequence BEGINS on that same flat colour, which turns out to be another round object the camera is leaving. Join frames are graded to the exact hex below so the concatenation is seamless.

BAR = 1.860352 s. Delivery per session: ONE file `film/out/v3/<session>.mp4`, 960x540, 30 fps, libx264 crf 12, yuv420p, no audio, exactly round(bars * BAR * 30) frames, first 2 frames = IN colour full frame, last 2 frames = OUT colour full frame. Ring centre at frame centre at every join. Speed at the join: fast, no ease-out before a ring, no ease-in after one.

| Session | Bars | Frames | IN | Content | OUT |
|---|---|---|---|---|---|
| paper (open) | 0-4 | 223 | white page `#F4F1EA`, "Koo." | first "o" tears open from frame 0, torn petals whip past the lens, fly through | dawn sky: home's frame-0 pose (shared plate, no flat colour) |
| home | 4-16 | 670 | paper's last frame | stepped fall, one street run behind a walking villager, gold Picture House disc -> boiler-front disc of the moving locomotive, train ride nose-mounted, in on the wheel | wheel hub gold `#E0B030` |
| stanford | 16-21 | 279 | gold `#E0B030` = the gold of Hoover Tower's cap/vault seen close; pull out | tower plumb fall, Oval, tower door arch into the vault and out, campus run day to night in jumps, dive into the fountain basin | water `#2A6F8F` |
| sports | 21-28 | 391 | water `#2A6F8F`: surface breaks beside the rowing eight | rowing, skate, badminton, football, golf drive, then we are the basketball: release, arc, rim, net, golf hole | black `#000000` |
| ksig | 28-32 | 223 | black = bottom of a red pong cup, looking up at faces and party light, ball drops in; rise out of the cup | one pass through the party at head height, to the DJ deck | centre of the spinning record / speaker cone, black `#000000` |
| korea-day | 32-37 | 279 | black = jet engine intake, pull out to the wing | low flight, fog, Korea by day, roofs, palace gate | red paper lantern glow `#FF7A1A` |
| korea-night | 37-44 | 391 | lantern `#FF7A1A`, pull out into the neon street | sign loses words, walker wipe, subway (tunnel mouth = black fill mid-sequence), Han flight under the bridge, up through N Seoul Tower's ring to the moon | moon white `#F4F1EA` |
| reveal | 44-51 | 391 | white `#F4F1EA` = the sheet in the typewriter, pull back | typewriter O key struck -> speaker cone -> Beat Lab -> Cognition -> plumb drop on the Go stone -> keyhole -> pull back door, house, island | island centred, still receding (shared pose with paper) |
| paper (close) | 51-56 | 279 | reveal's last frame | island sits inside the second "o"; petals fold back; page locked | "Koo." on `#F4F1EA`, hold |

Rules: level horizon, straight line or one arc, never a heading reversal, `check()` on every table, `sway.py` on the file, play the MP4 before delivering. Film-only props and fixes are allowed and expected. Something alive (person, vehicle, ball, water) in every second of footage. If an existing approved shot fits between rings, reuse it rather than re-inventing it.

## Owner review of the v3 cut: ring chain cancelled as a rule

- Opening and ending use the site's real landing-page rip (src/stage/peephole), not a film-only tear.
- No invented circles, discs, hoops, arches or flat-colour hold frames. Real round objects only where natural (rim, golf hole, pong cup, jet intake, moon).
- Open on all three islands, one smooth descent into Home. One train shot.
- Sequences start and end on real picture in forward motion and join by a straight cut on the beat. Same frame counts.
- Each sequence shows around its place. Scene-change score above 0.25 inside a shot is a defect.
- Sound effects are real recordings mixed to be audible; the synthetic whoosh layer measured under 1 dB over the music.
