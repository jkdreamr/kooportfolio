# Reference study: style, music and edit (label `refs-style-music-edit`)

Scope: what six trailers teach about cutting to music, impact frames and style switches, miniature charm, and small-world personality, translated into shots for "Koo: The World Premiere".

## 1. What was actually inspected, and how

Method for every item marked "frame-sampled": the official upload was played in the session browser (YouTube, logged out, no download). A script seeked the HTML5 player and copied each frame to a 480 px canvas at a fixed step. Shot boundaries were detected from histogram and pixel differences between consecutive samples, then checked by eye on contact sheets. Timecodes are therefore accurate to the sampling step (0.1 s unless noted), not to the frame. Runs of 0.1 s "shots" are flash frames, glitches or overlays, not camera setups, and are called out as such.

Method for "audio-measured": the same playback was recorded from the local audio monitor to a private mono WAV, then analysed with SciPy (spectral flux onsets, autocorrelation tempo, 0.1 s loudness). Tempo values are estimates from that analysis. I did not transcribe music by ear and I make no claim about instruments, keys or lyrics.

Nothing third-party is committed. Frames, WAVs and contact sheets stayed outside the repository; contact sheets are uploaded as attachments (section 9).

| Reference | Source (official upload, YouTube ID) | Picture | Audio |
|---|---|---|---|
| Hi-Fi RUSH launch trailer | `O2i1Vq3Odbg` | Frame-sampled, full 146.6 s at 0.1 s | Measured, clean (0 stalls) |
| Clash of Clans: Ride of the Hog Riders | `XH3Xu1-cvII` | Frame-sampled, full 60.0 s at 0.1 s | Measured, 1 stall (about 1.5 s drift possible) |
| A Short Hike trailer | `l4bWwobx_LQ` | Frame-sampled, full 52.9 s at 0.1 s | Measured, clean |
| Riders Republic: The Finish Line | `_C3csO3XBnc` | Frame-sampled, full 92.6 s at 0.1 s | Measured, 1 stall |
| Riders Republic VFX breakdown | sauvage.tv article | Article text read. The embedded Vimeo breakdown video was NOT watched. | n/a |
| Spider-Man: Across the Spider-Verse trailer | `cqGjhVJWtEg` | Frame-sampled, full 149.9 s at 0.1 s | Capture failed, not analysed |
| Bomb Rush Cyberfunk release trailer | `VgCxJFMh1h8` | Frame-sampled 0 to 58.9 s and 69.2 to 72.9 s. 102 corrupt samples discarded, 58.9 to 69.2 s missing. | Recording had 47 stalls. Only the tempo of 1 to 25 s is used. |
| THE FINALS launch trailer | `D_-sYUHyhAw` | Frame-sampled first 39.5 s of 108 s only | Not analysed |
| Arcane / "Enemy" video | `D9G1VOjN_84` | Sampled first 85 s of 213 s at 0.2 s. Light look only. | Not analysed |
| The LEGO Movie trailer | `fZ_JOBCLF-I` | Sampled first 60 s of 180 s at 0.2 s. Light look only. | Not analysed |
| Overwatch "Hero" | `cPRRupAM4DI` | Sampled first 60 s at 0.2 s. Not reviewed closely. No findings claimed. | Not analysed |
| Lost & Crowned | `3bwYjmJom_o` | Only 11 s captured (player stalled). No findings claimed. | Not analysed |
| Sunset Overdrive, DEATHLOOP, VALORANT Duelists, Clash Royale, Into the Spider-Verse, Ghibli | located only | NOT inspected. No findings claimed. | n/a |

The six deep studies are the first six rows with picture coverage: Hi-Fi RUSH, Hog Riders, A Short Hike, Riders Republic, Across the Spider-Verse, Bomb Rush Cyberfunk.

## 2. Numbers at a glance

| Reference | Length | Detected cuts incl. flashes | Median shot | Measured tempo | Longest hold |
|---|---|---|---|---|---|
| Hi-Fi RUSH | 146.6 s | 207 | 0.4 s | about 164 BPM in 60 to 127 s (weak estimate; onsets 0.365 s apart at 81.7 to 86.2 s) | 7.4 s freeze frame at 6.8 s |
| Hog Riders | 60.0 s | 19 | 3.3 s | none stable (dialogue and effects lead) | 5.8 s, twice |
| A Short Hike | 52.9 s | 15 | 2.5 s | 99.4 BPM | 14.3 s title hold |
| Riders Republic | 92.6 s | 73 | 0.5 s | 117.5 BPM | 6.3 s oner at 2.6 s |
| Across the Spider-Verse | 149.9 s | 113 | 0.6 s | not measured | 29.3 s quiet scene at 14.0 s |
| Bomb Rush Cyberfunk (0 to 59 s) | 59 s | about 80 | 0.5 s | about 136 BPM (1 to 25 s) | 8.5 s fake boot screen at 36.1 s |

Two things repeat across all six. First, every fast trailer contains one hold that is 10 to 50 times its median shot. Second, the median shot in the fast ones is one beat: Hi-Fi RUSH 0.4 s against a 0.366 s beat, Riders Republic 0.5 s against a 0.511 s beat, Bomb Rush 0.5 s against a 0.44 s beat.

## 3. Deep studies

### 3.1 Hi-Fi RUSH launch trailer: cold open, rewind, and the "insert ladder"

Shot list, 3.0 to 34.5 s:

| Time | Dur | Content | Device |
|---|---|---|---|
| 3.0 to 6.8 | 3.8 | LED sign "SELF-DESTRUCT", hero face, robot, countdown "2", "1", "BOOOOOM". 18 detected changes. | Every other sample is the same image under a flat red wash. The red flash is the beat, not a new shot. |
| 6.8 to 14.2 | 7.4 | Hero frozen mid-leap in red and cream duotone, pause glyph top left | Freeze frame. Loudness drops twice inside it (about 9.5 to 10.1 s and 12.3 to 12.7 s). |
| 14.2 to 17.8 | 3.6 | 25 images at 0.1 to 0.3 s each, all with a "REW" tape overlay and horizontal tearing | Whole trailer in reverse as a montage |
| 17.8 to 18.6 | 0.8 | Black | Reset |
| 18.6 to 18.9 | 0.3 | Spotlight snaps on | First beat of the "real" start |
| 18.9 to 19.6 | 0.7 | Hand drops a music player into a bin | Insert |
| 19.6 to 20.2 | 0.6 | Legs on a table | Insert |
| 20.2 to 21.1 | 0.9 | Torso, jacket opens | Insert |
| 21.1 to 22.7 | 1.6 | Music player embedded in chest, ECU | Insert, the "why" object |
| 22.7 to 24.1 | 1.4 | Face, eyes widen | First face |
| 24.1 to 25.9 | 1.8 | Robot hand flexes against dark factory | Insert |
| 25.9 to 26.5 | 0.6 | Scarf whip, three white speed arcs drawn on | 2D smear over 3D |
| 26.5 to 28.2 | 1.7 | Robot head, concentric ring pulses red, green, white, green | The world pulses on the beat |
| 28.2 to 28.8 | 0.6 | Sneaker taps, yellow "!!" tick marks pop at the toe | Diegetic tap gets a graphic |
| 28.8 to 30.0 | 1.2 | Two action beats, one with a full-frame white X slash at 30.1 | Impact frame |
| 30.0 to 31.8 | 1.8 | Hero close-up, slow push | Calm before reveal |
| 31.8 to 34.1 | 2.3 | First wide of the whole city, camera pulls back and tilts | Establishing shot arrives 13 s after the story starts |
| 34.1 | | Gameplay with a drawn "BAM!" | |

Findings:
- The trailer opens on its ending, freezes for 7.4 s, rewinds through 25 flash images in 3.6 s, cuts to black, and only then starts. The freeze is the longest shot in a film whose median is 0.4 s.
- From 18.6 to 31.8 s there are nine inserts of body parts and objects (0.6 to 1.8 s each) before any wide shot. Scale is withheld, then paid off in one 2.3 s wide.
- Audio: a loudness dip at about 30.7 to 31.2 s sits just before the cut to the city wide at 31.8 s. A second dip at about 57.0 to 57.4 s sits before the "PERFECT!" combat run at 59.1 s. Sound empties first, picture changes second.
- Comic language that is cheap to copy: flat single-colour wash on alternate frames (3.0 to 6.8), drawn text "BAM!" 34.1 and "BOOM" 62.1, radial speed lines behind a face 51.2, vertical split panels of four characters 54.6 to 55.8, full-frame cyan flash 66.4 and 68.5.
- End: logo holds 4.1 s (127.0 to 131.1), then a 4.3 s joke stinger (hero gets his ID card, points at camera) before the end card at 137.0. Audio is silent from about 136.6 s.

Buildable for Koo:
1. Cold open on the ending. First picture after the opening "Koo" card: 3 s of the film's final image (the jet banking over all three islands), freeze it in a two-colour wash for 2 s, then a 2.5 s rewind montage of 20 to 25 frames (one per location: stadium, Go room, rowing race, Hoover tower, Namsan tower, subway, photo booth) with a tape "REW" mark, ending on the white 2D portfolio page. The paper rip then starts the story properly. This solves "begin on Koo, end on Koo" as a loop and previews every location in under 3 s.
2. Insert ladder for the Home village before any wide: Go stone placed on the board (0.6 s), piano key pressed in the music room (0.6 s), pen on paper in the writing room (0.9 s), kitchen pan (0.6 s), projector beam in the movie theater (0.9 s), villager NPC looks up (1.4 s), then the first full diorama wide of the Home island (2.5 s) on the downbeat. Total about 8 s.
3. One-colour wash as the beat. In post, tint alternate beats of the countdown section with a flat multiply layer in one accent colour. No new renders needed.
4. Stinger after the title: 3 to 4 s of one villager NPC doing something small (waving at the departing train) between the reveal line and the final "Koo".

### 3.2 Ride of the Hog Riders: comedy timing and scale in a toy world

Shot list, full film:

| # | Time | Dur | Content | Camera and cut logic |
|---|---|---|---|---|
| 2 | 1.0 to 3.3 | 2.3 | Village under attack, wide | Establishes miniature world in one shot |
| 3 | 3.3 to 4.3 | 1.0 | Archer peeks from behind a wooden wall that fills the left 40% of frame | Foreground wall as wipe-ready edge |
| 4 | 4.3 to 6.5 | 2.2 | Explosion, dust fills frame | Dust carries the cut |
| 5 | 6.5 to 9.8 | 3.3 | Archer and pig at the hut | |
| 6 | 9.8 to 11.9 | 2.1 | Hog Rider close-up, grins, cups hand, yells | Action begins... |
| 7 | 11.9 to 15.9 | 4.0 | Empty meadow. Nothing happens for 4 s. | ...answer is withheld. Loudness falls to its lowest point of the film at about 15.5 to 17 s. |
| 8 | 15.9 to 20.8 | 4.9 | Same framing family: a rider at a fence with a pig, hears the call at 19.7, exits right as a blur at 20.6 | Exit frame right |
| 9 | 20.8 to 22.5 | 1.7 | Empty lake | Second empty beat, shorter |
| 10 | 22.5 to 26.9 | 4.4 | Rider and pig in a bathtub over a fire, static | Gag variation 2 |
| 11 | 26.9 to 32.0 | 5.1 | Tiny rider on a cliff with one tree against sky. A giant translucent head yelling fades in behind at 28.1, rider leaps off right at 31.4 | Scale gag: the sound is drawn as a sky-sized figure |
| 12 | 32.0 to 37.8 | 5.8 | Riders arm-wrestling, crowd | |
| 13 | 37.8 to 41.8 | 4.0 | Tavern table of pigs and riders | |
| 14 | 41.8 to 42.8 | 1.0 | Pig charges at lens, low angle | Shortest shot starts the payoff |
| 15 to 16 | 42.8 to 48.9 | 6.1 | Riders converge across a field at golden hour, screen left to right | The two exits I could see (20.6 s, 31.4 s) were to the right, and the riders here face right |
| 17 to 18 | 48.9 to 56.7 | 7.8 | The gathered army | Loudness is flat and at its maximum from 42 to 51 s |

Findings:
- Call and response with a growing gap: yell (2.1 s), empty (4.0 s), answer 1 (4.9 s), empty (1.7 s), answer 2 (4.4 s), answer 3 with the scale gag (5.1 s). The rule of three is cut with the empties getting shorter.
- All camera setups from 11.9 to 31.9 are locked off or near static. Motion comes only from characters leaving frame, always to the right. Screen direction is the continuity device, not camera movement.
- Scale is told by one tiny figure on a cliff edge with a single tree against empty sky, then by placing something huge behind it.
- Sound leads: the quietest moment in the film is the gap before the first answer, and the loudest plateau begins on the 1.0 s pig charge.

Buildable for Koo:
5. "The announcement" gag with our transit. A villager NPC at the Home town hall rings or shouts (2 s). Cut to a locked-off, empty Stanford skate park (2.5 s, near silence, only wind). An NPC rolls in, hears it, exits frame right. Cut to the empty Han river bridge (1.5 s). A Korea NPC in the photo booth pokes a head out of the curtain, exits right. Third answer: tiny NPC on the stargazing hill against the night sky, and the Korean subway announcement chime plays as the "call". Then all three ride the train on the viaduct, left to right, on the drop. Keep every exit frame right so the train direction pays it off.
6. Giant-in-the-sky scale shot: a tiny NPC on the edge of the Home island with one tree, the other two islands large and soft in the haze behind, held 4 to 5 s. This is the single best "it is a floating diorama" shot and needs only a long lens and fog.
7. Use static cameras for all NPC comedy. Save camera movement for transit (train, jet, rowing).

### 3.3 A Short Hike: the miniature world as a metronome

Shot list, full film (music measured at 99.4 BPM, one bar of four beats = 2.41 s):

| # | Time | Dur | Content |
|---|---|---|---|
| 2 | 1.4 to 4.9 | 3.5 | High three-quarter view of the trail, slow drift, tiny bird character walking |
| 3 | 4.9 to 7.1 | 2.2 | Top-down water texture with credit "a game by..." centred |
| 4 | 7.1 to 9.6 | 2.5 | Cliff path, character crossing |
| 5 | 9.6 to 11.9 | 2.3 | Top-down pond with credit "with music by..." |
| 6 | 11.9 to 14.5 | 2.6 | Beach hut and cove |
| 7 | 14.5 to 16.9 | 2.4 | Trail signpost pop-up in the world's own UI |
| 8 | 16.9 to 19.4 | 2.5 | Waterfall and forest |
| 9 | 19.4 to 22.1 | 2.7 | Character gliding over a geyser, camera looks straight down |
| 10 | 22.1 to 24.2 | 2.1 | Campsite |
| 11 | 24.2 to 26.3 | 2.1 | Snow zone, whole palette turns blue-violet |
| 12 | 26.3 to 29.0 | 2.7 | Snow ledge, falling snow |
| 13 | 29.0 to 33.4 | 4.4 | Back to autumn, glide along the coast |
| 14 | 33.4 to 38.5 | 5.1 | Character under one orange tree, slow push |
| 15 | 38.5 to 52.9 | 14.3 | Glide into a pale wash, title "a short hike" at about 38.5, then "spring 2019" |

Findings:
- Shots 3 to 12 average 2.4 s. That is one bar at the measured tempo. Ten consecutive one-bar shots, then the shots double (4.4 s, 5.1 s), then one 14.3 s hold. The cut rate halves as the music thins: loudness steps down about 5 dB at 33 to 34 s exactly where the 5.1 s shot begins.
- Music enters at about 5 s after a quiet 1.3 s logo and 3.5 s of near-ambient first shot (below minus 33 dB until 5.0 s). The world is seen before the tune starts.
- The character is 2 to 4% of frame height in every shot. Scale comes from the constant high three-quarter angle plus thin white wind streaks that cross the frame.
- Credits sit on top-down texture plates (water, pond) rather than black cards, so the film never leaves the world.
- The one palette switch (snow, 24.2 to 29.0, two shots, 4.8 s) is placed at 46% of the runtime and reverts on a hard cut.
- No camera move is faster than a drift. Charm comes from regularity, not motion.

Buildable for Koo:
8. A "one bar, one place" passage of eight shots for the Stanford island in diorama camera, each exactly one bar: Hoover tower, Kappa Sigma house, gym, basketball court, badminton, skate park, golf green, boathouse. Same lens, same height, same slow drift direction, a single moving NPC in each. At 120 BPM that is 8 x 2.0 s = 16 s.
9. Text plates on top-down world textures: the Han river surface seen straight down, the stadium turf, the Go board grid. Use these for the two or three title cards instead of black.
10. One palette break at about 45% of runtime: the stargazing hill at night for two bars, hard cut in and hard cut out.
11. Halve the cut rate for the reveal. When the film says the world is one person's portfolio, go from one-bar shots to two-bar shots and finish on a hold of at least 10 s for "Koo".

### 3.4 Riders Republic "The Finish Line": the oner out of a window, style switches, wipes

Shot list, 2.6 to 17.6 s and 47.8 to 60.4 s (117.5 BPM, beat 0.511 s):

| Time | Dur | Content | Device |
|---|---|---|---|
| 0.0 to 2.2 | 2.2 | Live-action passenger on a night flight playing on a handheld | Frame story |
| 2.6 to 8.9 | 6.3 | Camera pulls back from his face, passes through the oval window at about 3.7, slides along the fuselage 4.5 to 5.9, wide of the jet above clouds 6.1 to 7.7, colour shifts to teal, then the jet is revealed to be a reflection in a snowboarder's goggles at 8.1 to 8.5 | One continuous move: interior, through an aperture, exterior, into a reflection. Three scale changes, zero cuts. |
| 8.9 to 12.5 | 3.6 | Rider tips backward and falls away from camera, shrinking to a dot by 11.5 | Scale by shrinking the subject, not by moving the camera |
| 12.5 to 13.0 | 0.5 | Five 0.1 s frames: white speed streaks at 12.3, then flat cel-shaded rider, helmet ECU, cartoon clouds | Style switch from photoreal to 2D lasts half a second, announced one frame early by the streaks |
| 13.0 to 14.5 | 1.5 | 2D rider in a drawn puff cloud, then tiny in blue sky | |
| 14.5 to 15.1 | 0.6 | Magenta field with lime lightning, drawn smoke burst | Impact frame |
| 15.1 to 16.5 | 1.4 | Group of riders bursts out of the smoke toward lens | |
| 16.5 to 16.7 | 0.2 | Cartoon mask ECU, then abstract paint blobs on grey | Two-frame flash |
| 16.7 to 17.6 | 0.9 | Back to photoreal snow, rider streaks through | Returns to the base look on a body wipe |
| 47.8 to 48.9 | 1.1 | Bike lands among cafe tables; a spectator's back crosses and fills frame at 48.7 | Foreground body wipe |
| 49.3 to 49.6 | 0.3 | Hot dog, product-shot framing, red speed lines | Comedy insert, under one beat |
| 49.6 to 50.4 | 0.8 | Rider hit by the hot dog, drawn "POW" at 50.0, halftone face at 50.2 | Three 0.1 to 0.3 s graphic frames |
| 51.1 to 51.8 | 0.7 | Forest trail, a blue smoke trail enters | |
| 51.8 to 52.2 | 0.4 | Blue smoke fills the entire frame at 52.0 to 52.2 | Colour-fill wipe |
| 52.2 to 53.4 | 1.2 | Bike emerges from the blue, dust takes over | Wipe out through dust |
| 53.5 to 55.2 | 1.7 | Wingsuit flier grows from small to filling frame and passes lens | Subject passes lens |
| 55.2 to 57.0 | 1.8 | Second flier rushes at lens, face fills frame | |
| 57.0 to 59.0 | 2.0 | Aerial descends to a dinner table in the desert; a diner's back fills frame at 58.0 | Body wipe again |
| 59.0 to 60.4 | 1.4 | Cut back to the passenger on the plane, same framing as shot 1 | Frame story returns. Loudness dips at 58.6 to 59.1 s. |

Findings:
- Measured onsets at 49.16, 49.67, 50.18, 51.20, 52.23, 52.74 s are one or two beats apart at 117.5 BPM. Detected cuts at 49.6, 50.0 or 50.4, 51.1, 51.8, 52.2 fall on or one sample (0.1 s) before those onsets. Cuts land on the beat or a hair early, never late.
- Three clear loudness dips, each on a return to "reality": 44.8 to 45.1 s (cut to the resort sign at 45.0), 58.6 to 59.1 s (cut to the passenger at 59.0), 80.9 to 82.6 s (before the end-card voice). Silence marks the frame story.
- The style switches are short: 12.5 to 16.7 s is 4.2 s of 2D inside a photoreal film, and it enters and leaves through one-frame streak or blob flashes. Later ones (20.8 s graffiti frame, 50.0 s "POW") are 0.1 to 0.3 s.
- The wipes I could identify are physical: a body, a smoke colour, dust, or the subject hitting the lens. I saw no dissolves on the contact sheets for 0 to 72 s (0.1 s sampling could hide very short ones).
- From the Sauvage article (text only): the shoot moved from location to a green-screen stage with a built ramp; the director says it was "shot at different speeds; high speed, with phantom, different angles, from a meticulously worked storyboard", that the constraint let them make "a piece that channeled video game visual codes", and that they "used 3D Scan, Unreal, fans, harnesses and ramps". The lesson I take: speed ramps and game-style graphics were planned in the storyboard, not found in the edit.

Buildable for Koo:
12. The window oner for the jet. Start inside the jet on an NPC passenger, pull back through the cabin window, slide along the fuselage, go wide to show the jet between two islands, then let the frame become a reflection in the Namsan tower observation glass (or a villager's glasses) as the Korea island arrives. About 6 s, no cut, three scale changes. In R3F this is one camera spline plus a render-to-texture or a matched cut hidden in the reflection.
13. Paper-rip as a physical wipe family. Open with the white 2D page tearing into the world, then reuse white paper as the wipe three more times: a page blows across lens at the writing room, the photo booth flash whites out the frame, the rowing race splash fills frame with white water. Every transition is a physical white fill, so the opening device becomes the film's grammar.
14. Half-second style switch at the highest-energy sport beat. On the basketball dunk (or the skate park trick), insert 4 to 6 frames of flat 2D: one frame of white speed streaks, a two-colour cel pose, a drawn "SWISH" or Korean onomatopoeia, then back to 3D on the landing. Total under 0.6 s. Do it at most three times in the film.
15. Shrink the subject to state scale: at the end of the jet shot, hold the camera and let the jet fall away to a dot against the islands over 3 s.
16. Silence marks the truth. Each time the film cuts back to the white portfolio page (the "reality" layer), drop the music for 0.3 to 0.5 s around the cut.

### 3.5 Across the Spider-Verse trailer: glitch logos, the long quiet, compositional echoes

Picture only. No audio claims.

| Time | Dur | Content | Device |
|---|---|---|---|
| 0.0 to 5.0 | 5.0 | Micro-teaser: four words "NEW" "TRAILER" "STARTS" "NOW" over four different shots, then flashes | Text one word per cut |
| 8.5 to 14.0 | 5.5 | Studio logos, each shown clean for under 1 s and broken by 0.1 s glitch frames in a different art style (halftone dots, hot pink line art, flat green card, comic panel "MARVEL" in two styles) | 17 detected changes in 5.5 s. Even the logos carry the style thesis. |
| 14.0 to 43.3 | 29.3 | Dim domestic scene, near-static camera | The longest shot family in the trailer comes first, straight after the fastest passage |
| 43.3 to 55.0 | 11.7 | Six shots of 1.4 to 2.6 s: comic in a hand, shopkeeper, mirror, hero falling on an orange field | Even pulse |
| 61.6 to 65.0 | 3.4 | Hero swings left to right down a street; a taxi is caught in webs; dark foreground pillars cross frame at 62.8 to 64.9 | Foreground geometry crossing lens while the subject continues |
| 65.2 to 67.3 | 2.1 | Four shots of 0.2 to 0.7 s: handshake on a purple portal, tiny figure high over the skyline, the same leap as a flat blue silhouette on a yellow starburst over green halftone at 66.4, then the same pose again in full render at 67.0 | The same leap is shown in three styles in three consecutive shots, pose matched |
| 67.3 to 74.7 | 7.4 | Four ordinary-life shots, 0.8 to 2.3 s | |
| 74.7 to 78.7 | 4.0 | Character centred inside nested orange hexagons, camera pulls back | Portal as frame within frame |
| 81.4 to 84.3 | 2.9 | 14 changes: masks in ECU alternating red and blue lighting, hexagon tunnel, white-out at 83.5 to 83.9, world fades up from white | Flash run, then white fill as the wipe into a new place |
| 84.3 to 93.1 | 8.8 | Two calm shots of 4.6 and 4.2 s, one with the frame rotated about 150 degrees | Calm after the flash run |

Findings:
- Fast to slow is the opening structure: 5.5 s of glitching logos (0.1 s frames) into a 29 s quiet scene. The contrast ratio is roughly 300 to 1.
- The style switch is always pose matched. At 66.1, 66.4 and 67.0 the figure has the same silhouette in three treatments, so the eye reads one continuous leap.
- New worlds are entered through a white-out (83.5 to 83.9) or through a geometric portal that frames the character (74.7 to 78.7).
- Two-colour lighting swaps (red frame, blue frame) on the same ECU at 81.6 to 82.3 do the job of cuts.

Buildable for Koo:
17. Three islands, one pose. Match-cut the same NPC jump (or the same walking silhouette) across Home, Stanford and Korea in three consecutive two-beat shots, each with its island's palette and one in a flat two-colour treatment. Pose and screen position identical. This says "one person, three places" without a word.
18. Glitch the opening word. The opening "Koo" card holds clean for 1 s, then breaks into 5 one-frame variants (blueprint wireframe of the island, halftone, Hangul 구, hand-drawn, pixel) before the paper rip. The closing "Koo" is the same card with no glitch, held long.
19. Frame within frame for the reveal: pull back from the world through the torn-paper hole so the 3D world sits inside a ragged white aperture, the reverse of the opening rip.
20. Put the quietest scene directly after the fastest passage: after the rewind montage (idea 1), hold the white page for a full 3 s.

### 3.6 Bomb Rush Cyberfunk release trailer: whip-fills, world-as-canvas, the fake crash

Picture 0 to 58.9 s only. Tempo about 136 BPM measured on 1 to 25 s; other audio timing not usable.

| Time | Dur | Content | Device |
|---|---|---|---|
| 0.9 to 3.3 | 2.4 | Low wide-angle on dancers on a checker floor, camera tilted about 20 degrees, slow push | Dutch angle plus checker floor gives depth with no camera travel |
| 3.3 to 4.3 | 1.0 | Black circles iris over the picture, then the frame inverts to white with colour fringing, 0.1 to 0.4 s each | Graphic iris plus inversion as a cut |
| 4.3 to 6.1 | 1.8 | Skater grinds a sign shaped like a keyboard, then airborne between towers shot from below | The environment is literally an instrument |
| 6.1 to 6.7 | 0.6 | Spray-aim reticle, orange blob, single full white frame at 6.4 | One white frame as the hit |
| 6.7 to 7.4 | 0.7 | Character tumbles | |
| 7.4 to 8.0 | 0.6 | Graffiti piece appears on the wall | The world is changed by the character |
| 8.8 to 9.6 | 0.8 | Flat side-on elevation of red rails over sand | Sudden orthographic-feeling plate |
| 9.6 to 11.5 | 1.9 | Character in front of a mural three times their height | Scale by art on the wall |
| 13.3 to 13.5 | 0.2 | Brushed "BRC" tag fills frame | Logo as a 0.2 s flash, mid-trailer |
| 15.9 to 19.4 | 3.5 | Menu-style inserts: bike select, outfit select, with UI visible | Game UI used as rhythm shots, 0.1 to 0.9 s each |
| 23.3 to 25.5 | 2.2 | Second graffiti sequence, yellow disc fills frame at 24.6 | Colour-fill wipe |
| 36.1 to 44.6 | 8.5 | Picture collapses to a line at 36.3, black, then a fake operating-system boot screen 39.9 to 43.2, then white circuit lines draw over it 43.2 to 44.4 | A staged crash and reboot at 49% of the sampled run |
| 44.6 onward | | Faster and brighter second half; yellow full-frame flashes at 45.6, 53.1; disc wipe 55.5 | The drop after the fake crash |

Findings:
- The longest "shot" is a fake crash: 8.5 s of black and a boot screen in a trailer with a 0.5 s median. It splits the film into two halves and resets the ear before the second drop.
- Full-frame single-colour frames (white 6.4, yellow 24.6, 45.6, 53.1, 55.5) are used about every 8 to 10 s as cut punctuation.
- The world is made personal by showing the character marking it (graffiti at 7.4, 9.6, 24.1, 55.8). Every third or fourth shot shows a wall that now carries a tag.
- Game UI (menus, combo counters) is left visible and cut as rhythm inserts.

Buildable for Koo:
21. The fake "page reload" break. At about 50% of runtime, collapse the picture to a horizontal line, show 2 s of the white 2D portfolio page with a blinking cursor in total silence, then tear it again on the second drop into the Korea island at night. Reuses the paper rip, costs one screen recording of the real site.
22. Marking the world: show Koo's actual work appearing in the world as the camera passes, one item per bar. A paper title unrolls on the CS lab wall, a Go record on the Go room board, a film poster lights on the movie theater marquee, the Cognition office sign switches on. Each is the equivalent of the graffiti tag: the world is authored.
23. UI as rhythm: cut 0.2 to 0.4 s inserts of the real in-world UI (the island select, the rowing race timer, the basketball score) on off-beats in the sport montage.
24. Checker floor Dutch angle: the Go board is our checker floor. Open the Go room on a low, 20 degree tilted wide lens across the board grid with stones in the foreground.

## 4. Lighter observations (partial sampling, treat as leads)

- THE FINALS launch trailer, 0 to 39.5 s only: title text is baked into the world as signage and then glitched ("LAS VEGAS" at 8.9 s, "SEASON 1" in two colourways at 27.2 and 28.1 s). Median detected interval is 0.2 s because of light flashes. Idea: letter the three island names as in-world signs (stadium scoreboard, Hoover tower banner, Seoul subway LED board) instead of overlays.
- Arcane "Enemy" video, 0 to 85 s at 0.2 s: 0.2 s poster-style frames at 21.0 and 25.2 s (character cut out on white with the title in block letters and paint strokes) interrupt otherwise 2 to 5 s painterly shots. Idea: one 0.2 s cut-out poster frame per island, NPC on white with the island name, placed on a snare.
- The LEGO Movie trailer, 30 to 60 s at 0.2 s: title cards sit on a studded brick texture, and the high three-quarter street view at 51.4 s (3.6 s) reads as a tabletop. Idea: same as idea 9, cards live on the world's own material.

## 5. Music lessons, with measurements

| Lesson | Evidence | Use in Koo |
|---|---|---|
| Median shot equals one beat in the fast films, one bar in the gentle one | Hi-Fi RUSH 0.4 s vs 0.366 s beat; Riders 0.5 s vs 0.511 s; Bomb Rush 0.5 s vs 0.44 s; A Short Hike 2.4 s vs 2.41 s bar | Pick the tempo first. I recommend 120 BPM: beat 0.5 s, bar 2.0 s, 12 frames per beat at 24 fps, 15 at 30 fps. Diorama passages cut per bar, sport montage per beat. |
| Cuts sit on the beat or up to 0.1 s early | Riders 49.6 to 52.2 s against onsets 49.67 to 52.23 s | Place every cut 1 to 2 frames before the transient, never after. |
| Sound empties before the reveal | Hi-Fi RUSH dip at about 30.7 to 31.2 s before the city wide at 31.8; Hog Riders minimum at about 15.5 to 17 s in the empty-meadow gap; A Short Hike below minus 33 dB until music enters at 5.0 s | 0.4 to 0.6 s of near silence before the first full three-island wide, and before the reveal line. |
| Silence marks the return to the frame story | Riders dips at 44.8, 58.6 and 80.9 s, each on a cut out of the fantasy | Drop the music on each cut to the white 2D page (ideas 16, 21). |
| Energy steps down with shot length, not with a fade | A Short Hike drops about 5 dB at 33 to 34 s where shots lengthen from 2.4 to 5.1 s | For the reveal, thin the arrangement on the same cut where shots double in length. |
| A long hold inside a fast film is the hook | Hi-Fi RUSH 7.4 s freeze; Bomb Rush 8.5 s fake boot; Spider-Verse 29 s quiet scene after glitch logos | Budget one hold of 3 to 4 s inside the fastest third of the film. |
| The loudest plateau starts on the shortest shot | Hog Riders 1.0 s pig charge at 41.8 s opens the 42 to 51 s plateau | Start the final montage with a 0.5 s shot of the train bursting from a viaduct arch toward lens. |
| The world pulses to the track | Hi-Fi RUSH ring pulses at 26.5 to 28.2 s and foot-tap ticks at 28.2 s | Animate world elements on the beat grid: stadium lights, Namsan tower beacon, subway LED board, lab monitors. |

Motif reuse and diegetic sound becoming score. What I can support from measurement is limited to the above; I did not transcribe motifs. The picture evidence for reuse is strong, though: Hog Riders repeats one call across four locations, Riders Republic returns three times to the same passenger framing, Hi-Fi RUSH shows the same LED sign at 3.1 s and inside the rewind at 14.2 s. The buildable version for Koo is a sound plan, offered as a design proposal rather than a finding:
- Motif: the three-note Korean subway arrival chime (or an original three-note figure in the same spirit, to avoid rights issues) is the film's signature. Heard first as a real announcement over the white page before the rip, then as the melody on the first drop, then solo on the music room piano under the final "Koo".
- Diegetic percussion that locks to the grid before the music enters: Go stone clicks on beats 1 and 3, the train's rail joints as eighth notes, the rowing race oar catches on beat 1 of each bar, a basketball bounce as the fill into the drop, the photo booth shutter as the snare on the three flash frames.
- Jet engine rise as the riser into the second drop; cut it dead for the page-reload silence (idea 21).

## 6. Proposed beat map (96 s at 120 BPM, 48 bars)

| Bars | Time | Section | Source of the idea |
|---|---|---|---|
| 1 to 2 | 0 to 4 | "Koo" card, glitches through 5 styles | 3.5 idea 18 |
| 3 to 6 | 4 to 12 | Cold open on the ending, freeze, rewind montage, white page hold in silence | 3.1 idea 1, 3.5 idea 20 |
| 7 to 8 | 12 to 16 | Paper rip. Subway chime, Go stone clicks start the grid | 3.4 idea 13, section 5 |
| 9 to 12 | 16 to 24 | Home village insert ladder, then first diorama wide on bar 12 | 3.1 idea 2 |
| 13 to 20 | 24 to 40 | Stanford, one bar per place, eight places | 3.3 idea 8 |
| 21 to 24 | 40 to 48 | NPC call and response across islands, static cameras, exits frame right | 3.2 idea 5 |
| 25 | 48 to 50 | Page-reload fake break, silence | 3.6 idea 21 |
| 26 to 29 | 50 to 58 | Jet window oner into Korea at night, stargazing palette break | 3.4 idea 12, 3.3 idea 10 |
| 30 to 37 | 58 to 74 | Drop. Beat-length sport and city montage: rowing, basketball with 2D switch, skate, subway, photo booth flashes, three-island pose match | 3.4 idea 14, 3.5 idea 17, 3.6 idea 23 |
| 38 to 41 | 74 to 82 | Authored-world pass: work appears on walls, two-bar shots | 3.6 idea 22, 3.3 idea 11 |
| 42 to 44 | 82 to 88 | Pull back through the torn paper hole, world inside the page. Music thins on the cut | 3.5 idea 19 |
| 45 | 88 to 90 | NPC stinger, waves at the train | 3.1 idea 4 |
| 46 to 48 | 90 to 96 | "Koo", clean, held 6 s, piano motif | 3.3 idea 11 |

## 7. Rules distilled for the edit

1. One beat or one bar. No shot length that is not a multiple of the beat except the planned holds.
2. One hold of at least 6 times the local median in every act.
3. Physical wipes only: paper, water, a body, a colour fill, the subject hitting lens. No dissolves.
4. Style switches under 0.6 s, pose matched, at most three.
5. Static camera for characters, moving camera for transit.
6. Withhold the wide. Inserts first, establishing shot on the downbeat.
7. Text lives on world surfaces.
8. Silence before every reveal and on every return to the white page.

## 8. Limits of this study

- Timecodes are to 0.1 s (0.2 s for the lighter items), from seek sampling, not from frame-accurate files.
- Spider-Verse has no audio analysis. Bomb Rush audio is tempo only and its last 14 s of picture are mostly missing.
- Hi-Fi RUSH tempo is a weak estimate (autocorrelation strength 0.15); the 0.365 s onset spacing at 81.7 to 86.2 s is the better evidence.
- Not inspected at all: Sunset Overdrive, DEATHLOOP, VALORANT cinematics, Clash Royale, Into the Spider-Verse, Ghibli films, the Sauvage breakdown video. Overwatch "Hero" and Lost & Crowned were opened but not analysed. No finding in this report rests on them.
- No paid tools, logins or downloads were used.

## 9. Attachments (contact sheets, not committed)

- Hi-Fi RUSH shots 1 to 64: https://app.devin.ai/attachments/7e75d96f-d2e1-49d3-a320-76ff2c16dbda/hifirush_shots_1.jpg
- Hi-Fi RUSH shots 65 to 128: https://app.devin.ai/attachments/ca62fde0-e6aa-4724-b06e-0cd10d6d2abc/hifirush_shots_2.jpg
- Hi-Fi RUSH strip 0 to 17.6 s: https://app.devin.ai/attachments/e0a3ac3d-a8c5-44ff-a847-2d86c86cb410/hifirush_strip_0_17.6.jpg
- Hi-Fi RUSH strip 17.5 to 34.5 s: https://app.devin.ai/attachments/dedc0a65-320e-4941-a94f-dfca7199f3b8/hifirush_strip_17.5_34.5.jpg
- Hi-Fi RUSH strip 127 to 146.6 s: https://app.devin.ai/attachments/59f95d31-527a-4f22-befa-058740c43af2/hifirush_strip_127_146.6.jpg
- Hog Riders all shots: https://app.devin.ai/attachments/58d41bce-025c-4870-994b-d9ed56519717/hogriders_shots_1.jpg
- Hog Riders strip 9.5 to 33 s: https://app.devin.ai/attachments/59d100d8-22d5-4ffb-945f-9484ca1f165b/hogriders_strip_9.5_33.jpg
- Riders Republic shots 1 to 64: https://app.devin.ai/attachments/53a5a42b-3174-48c8-849d-4af9f4f49524/riders_shots_1.jpg
- Riders Republic strip 2.5 to 17.6 s: https://app.devin.ai/attachments/5c8b096d-132e-4b5d-a2ed-ff2ececbf5af/riders_strip_2.5_17.6.jpg
- Riders Republic strip 47.6 to 60.6 s: https://app.devin.ai/attachments/66a441f8-dbb4-4486-a02d-fc5676502a63/riders_strip_47.6_60.6.jpg
- A Short Hike all shots: https://app.devin.ai/attachments/bda49aa5-433d-4b25-9d44-6619f51c285c/shorthike_shots_1.jpg
- A Short Hike strip, full: https://app.devin.ai/attachments/01b4eff4-f1bf-480f-863c-aaf35e0032eb/shorthike_strip_0_52.9.jpg
- Across the Spider-Verse shots 1 to 64: https://app.devin.ai/attachments/bfa72fd8-0d46-454a-aca8-0564772772f4/spiderverse2_shots_1.jpg
- Across the Spider-Verse strip 61 to 84.5 s: https://app.devin.ai/attachments/0443d46b-5343-4d47-b775-f28bc121684d/spiderverse2_strip_61_84.5.jpg
- Bomb Rush Cyberfunk shots 1 to 64: https://app.devin.ai/attachments/6df7264f-ff1d-4524-9004-f15c4a4049d6/brc_shots_1.jpg
- Bomb Rush Cyberfunk strip 0 to 20 s: https://app.devin.ai/attachments/1329d70b-f9e8-4b9d-9403-3faba766f60f/brc_strip_0_20.jpg
- THE FINALS shots, 0 to 39.5 s: https://app.devin.ai/attachments/a3228002-773b-46d1-ad74-04c0eabcf3d7/finals_shots_1.jpg
- Arcane Enemy shots, 0 to 85 s: https://app.devin.ai/attachments/2163323a-2e8b-4714-8b87-0538dbbfcfd2/enemy_shots_1.jpg
- The LEGO Movie trailer shots, 0 to 60 s: https://app.devin.ai/attachments/d73a8d6b-f3c4-4056-b4d8-b763acb50896/lego_shots_1.jpg
