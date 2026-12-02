# Reference research: open-world game trailers and flythroughs

Label: `refs-game-trailers`. Branch: `film/r-refs-game-trailers`. For "Koo: The World Premiere".

Scope: island and world reveals, exterior to interior moves, scale changes, how a stylized world is made to feel large and alive, and trailer structure (cold open, title, escalation, button). Every section ends in "Build for Koo" items that name a place in our world.

## 1. What was inspected, and how

Method, identical for every video below:

1. The official YouTube upload was played once, start to end, in the session's Chrome browser (normal signed-out playback, fullscreen, player controls hidden).
2. While it played, the screen and the system audio were recorded privately with FFmpeg (`x11grab` at 15 fps, scaled to 960x540, plus the PulseAudio monitor). The player's `currentTime` was logged four times per second so every analysis timecode below is source time, not capture time. Captures live outside the repository and are not committed or shared.
3. FFmpeg scene detection (`select='gt(scene,0.22)'`) produced a shot list per video. Dissolves and fades are under-detected by this filter, so for slow trailers (Minecraft, Zelda, Mario) I relied on dense contact sheets instead (one frame every 0.5 s or 1.0 s) and read the cuts off those.
4. Audio was analysed only as numbers: RMS loudness per 0.5 s (to find hits, drops and silences) and an autocorrelation tempo estimate. I did not listen to the audio and did not transcribe dialogue. Any statement about "music" below means "the loudness envelope or tempo estimate shows this", nothing more.
5. I looked at every contact sheet listed in section 16 and wrote the shot lists from them.

Precision and limits:

- Timecodes are accurate to about 0.1 s (15 fps capture plus player clock jitter). This is sampled-frame analysis, not frame-by-frame analysis of the 24/30/60 fps masters.
- Shot durations come from the scene detector and were spot checked against dense sheets. Flash cuts shorter than about 0.2 s can be merged.
- Tempo values are estimates. Treat them as "roughly 2 beats per cut", not as a click track.
- Camera speed, easing and lens statements are read from frame-to-frame displacement on 0.5 s sheets. They are qualitative.

| # | Reference | Source actually played | Length captured | Depth |
|---|---|---|---|---|
| 1 | GTA VI Trailer 1 | youtube `QdBZY2fkU-0` | 0:00-1:30 (full) | Shot sheet (45 shots) + dense sheets 0:02-0:42 and 1:10-1:30 |
| 2 | Minecraft official trailer (2011) | youtube `MmB9b5njVbA` | 0:00-1:00 (full) | Dense sheet 0:00-1:00 at 0.75 s |
| 3 | Evil Genius 2 cinematic trailer (full version with gameplay middle) | youtube `7X7lTaYU1g8` | 0:00-4:16 (full) | Shot sheet (126 shots) + dense 0:00-1:22 and 0:24-0:48. The closing villain section 3:20-4:03 was captured but only measured for shot length, not shot-listed |
| 3b | Evil Genius 2 making-of | CG Channel article text, read in full (about 2,100 words) | n/a | Text only. The article's embedded webm clips were not played |
| 4 | Cities: Skylines Parklife release trailer | youtube `xci7WDuLw8Q` | 0:00-0:50 (full) | Shot sheet (15 shots) + dense 0:00-0:50 |
| 4b | Goodtimes Studio project page | goodtimesstudio.com/paradox-interactive.html, page text read; its embedded video `aEOrw7X2IOs` played (1:41) | 0:00-1:41 | Shot sheet only. The embed is a mixed studio reel, so I used the page text and the official Parklife upload for findings |
| 5 | Zelda: Tears of the Kingdom, Official Trailer #3 | youtube `uHGShqcAHlQ` | 0:00-3:54 (full) | Shot sheet (65 shots) + dense 0:00-1:10, 1:36-2:56, 2:56-3:52 |
| 6 | Forza Horizon 5 Official Announce Trailer | youtube `FYH9n37B7Yw` | 0:00-1:56 (full) | Shot sheet (62 shots) + dense 0:00-0:40 and 1:24-1:56 |
| 7 | Super Mario Odyssey trailer (Nintendo Switch Presentation 2017) | youtube `5kcdRBHM7kM` | 0:00-2:43 (full) | Shot sheet (70 shots) + dense 0:00-1:20 |
| 8 | Microsoft Flight Simulator E3 2019 announce trailer | youtube `ReDDgFfWlS4` | 0:00-1:45 (full, in two capture parts) | Shot sheet (51 shots) + dense 0:00-1:45 |
| 9 | Minecraft Legends, Announce Trailer | youtube `1JSjZqV-YK8` | 0:00-2:12 (full) | Shot sheet (37 shots) + dense 0:00-2:12, 0:14-0:32 and 1:26-1:38 at 0.5 s. The battle middle 0:39-1:22 was captured but not shot-listed |
| 10 | Ratchet & Clank: Rift Apart, Announcement Trailer | youtube `ai3o0XtrnM8` | 0:00-2:21 (full) | Lighter pass: dense 0:00-2:20 at 2 s and 0:56-1:36 at 0.5 s. Shot detector unreliable here (30 cuts found) |

Why these four additional references: Super Mario Odyssey (an ordinary place first, then a jump between kingdoms with opposite palettes, with a vehicle as the connective tissue, which is exactly our three-island problem), Microsoft Flight Simulator (the clearest case of cutting a world tour on a strict rhythmic grid, and of pairing a view from inside with the same thing seen from outside), Minecraft Legends (a blocky stylized world entered and left through an illustration on a printed page, the closest existing match to our paper rip), and Ratchet & Clank: Rift Apart (five contrasting worlds joined into one continuous move, which is our three-island problem at speed). Fortnite, Satisfactory, No Man's Sky, Breath of the Wild, Planet Coaster/Zoo, LEGO Worlds, Titanfall 2 and Apex were not inspected.

## 2. Structure at a glance

| Reference | Runtime | Cold open before first title or logo | First shot of the "hero" (car, character) | Longest unbroken shot | Typical cut length in the montage | End card share of runtime |
|---|---|---|---|---|---|---|
| GTA VI T1 | 1:30 | 8.3 s of prison scene, then the world; "presents" card at 0:14.8 | 0:06.6 | 7.4 s (0:11.0 ocean to skyline, includes the text) | 1.0-1.7 s, with 2.3-2.7 s holds | 13 s of 90 (14%) |
| Minecraft | 1:00 | No title until 0:53.5 | 0:07.5 | about 7 s (sunrise) | about 3 s, dissolves | 6.5 s (11%) |
| Evil Genius 2 | 4:16 | 51 s of cinematic before the logo at 0:55 | 0:17 (seen from behind) | 22.5 s (0:24.8 casino to lair) | 0.9-1.5 s in gameplay | long, with villain roll call |
| Parklife | 0:50 | Logos over the first aerial | none (a city) | 7.5 s (0:22.8 night ride pass) | 2.4 s | 19.8 s (40%) |
| Zelda TOTK 3 | 3:54 | 38 s before the logo appears mid-fall | 0:29 | 22.9 s (0:28.0 skydive) | 1.3-1.9 s | 15 s + 6.6 s stinger + date |
| Forza Horizon 5 | 1:56 | 24 s of empty landscapes | 0:24.9 (a body panel, not the whole car) | 11.2 s (final crater aerial under the logo) | 0.6-2.0 s, bursts of 0.2 s | 16 s (14%) |
| Mario Odyssey | 2:43 | 16.8 s of a city with no hero | 0:18.5 | 14.1 s (0:01.7 crane down the city) | 1.5-2.5 s | about 25 s |

Three patterns repeat across all of them and should set our skeleton:

1. **The world is shown empty first.** Forza holds 24 s, Mario 17 s, Zelda 26 s, Minecraft 7 s before any protagonist. The audience reads the place before anyone moves in it.
2. **Every trailer contains one long shot that is 5 to 15 times the median cut length**, placed either right after the cold open (GTA 0:11, EG2 0:24, Zelda 0:28) or as the last image (Forza 1:39). The long shot is always a change of altitude: sky to ground, ground to interior, or interior back out.
3. **The title sits on moving picture, not on black**, in the references that feel most alive (Zelda's logo over the fall, Forza's logo over the crater pull-out, Minecraft's logo over the canopy). Parklife's 20 s card on a static plate is the counterexample.

## 3. GTA VI Trailer 1 (strongest 0:02.7-0:41.5)

Sheets: [shots](https://app.devin.ai/attachments/7553312f-6bb0-4b1a-afa7-dcb8c9bd20b3/sheet_shots_1.jpg), [dense 0:02-0:42](https://app.devin.ai/attachments/52795e09-314e-4cd6-8c13-bd54c8b2e343/dense_2_42.jpg), [dense 1:10-1:30](https://app.devin.ai/attachments/79875d8d-5175-466b-8285-f9aa810da097/dense_70_90.jpg)

Tempo estimate 116-118 BPM (one beat is about 0.515 s). Most cuts are 2, 3 or 5 beats long.

| Time | Dur | Picture | Camera and cut notes |
|---|---|---|---|
| 0:00.0 | 2.7 | Ratings card, near silent | Picture and loudness start together at 0:02.7 |
| 0:02.7 | 2.3 | Pink sunset aerial over a highway | Slow forward drift. Warm palette established |
| 0:05.0 | 1.6 | Razor wire against the same sky | Foreground silhouette. Tells you "institution" without a sign |
| 0:06.6 | 1.9 | Interior, figure seen through a window | Exterior to interior is done by a cut onto a window frame, not a move |
| 0:08.5 | 1.2 | Two people across a desk | Lip movement visible, line not transcribed |
| 0:09.7 | 1.3 | Single on the lead | Last frame is her face, held still |
| 0:11.0 | 7.4 | **Top-down teal sea with a yacht, camera tilts up past the surf line (0:12.5) to the beach, to the skyline (0:14.0)**. "presents" text fades on at 0:14.8, picture fades under it at 0:17.0 | Hard cut lands on a loudness jump. Colour flips from pink and orange to teal in one frame. One move changes the subject three times (water, people, city) without cutting. The tilt eases in for about 1 s and eases out as the skyline settles |
| 0:18.4 | 0.8 | Low angle up palm trunks and towers | 1.5 beats. A vertical "exclamation mark" after the title text |
| 0:19.2 | 2.7 | Golden swamp, airboat. Birds take off in the foreground at 0:21.0 | Foreground wildlife launches on the half bar |
| 0:21.9 | 1.5 | Beach crowd | People medium |
| 0:23.3 | 1.5 | Speedboat against a container ship | Scale pair: small fast object beside a large slow one |
| 0:24.9 | 2.7 | Night, car, passenger standing through the roof | First night shot |
| 0:27.5 | 1.5 | Day street, cars | Back to day |
| 0:29.0 | 1.0 | Club interior | Interior, magenta |
| 0:30.0 | 2.6 | Rooftop, two men | Hold |
| 0:32.6 | 1.6 | Neon strip, night | |
| 0:34.2 | 1.5 | Club crowd | |
| 0:35.7 | 1.7 | Aerial of a long bridge with a seaplane | Aerial reset before the next block |
| 0:37.5 | 2.3 | Rooftop pool, a woman turns to camera | Movement toward lens ends the block |
| 0:39.8 | 1.7 | Giant sign letters at sunrise | Place name read off world geometry, not an overlay |

Then: 0:41.5-0:59.5 a montage inside phone-video frames (1.0-1.5 s each), 1:00.5-1:12.9 action at 1.0 s per cut (2 beats), **1:12.9 a 3.7 s quiet two-shot, the longest hold since 0:11**, 1:16.6 both leads walk into the lens and the frame goes black at 1:18.7, logo draws on from 1:19.

Findings:

- **Palette alternation rule.** Between 0:18.4 and 0:41.5 no two adjacent shots share time of day and dominant hue. The order is gold, day blue, day blue-grey, night, day, magenta interior, dusk, neon night, club, day aerial, dusk, sunrise. A cut is always a change of light, which makes 12 locations feel like 12 districts rather than 12 angles.
- **Shot-size rotation.** Wide or aerial, people medium, vehicle, interior, repeat. Never two aerials in a row.
- **The breath before the button.** A 3.7 s quiet hold (about 3 times the local median) immediately before the last 2 s of action and the title.
- **Exit through the lens.** The final shot before the logo ends with subjects walking into the camera until they black it out. The logo then needs no transition.

Build for Koo:

1. **G1, the altitude tilt.** After the cold open, hard cut on the first downbeat to a straight-down shot of open sky and cloud tops between islands with the jet's contrail or the train on the viaduct as the small moving object (the yacht). Tilt up over 5 s: viaduct, then the Home island edge with villagers, then the whole Home skyline with the stadium and town hall. Subject changes three times in one move. Budget 7 s including a small "Koo presents" style line only if the director wants text there; otherwise leave it clean.
2. **G2, light flips on every cut.** Use `IslandJourney` time-of-day control so that consecutive montage shots never share a sky. Proposed order for a 12-shot world block: Home morning, Stanford noon, Korea night neon, Home golden hour (stadium), Stanford dusk (Hoover Tower), Korea dawn (palace), Home night (movie theater marquee), Stanford morning (rowing), Korea day (Han bridge), Home dusk (stargazing hill), Stanford night (gym windows lit), Korea sunset (Namsan). One island never appears twice in a row.
3. **G3, place names from world text.** Use signage already in the world (stadium lettering, subway station signs, theater marquee) the way the giant sign reads at 0:39.8. This respects the rule that on-screen text is only "Koo" plus text that exists in the world.
4. **G4, scale pairs.** Frame the rowing shell passing under the Han River bridge or beside the viaduct pylons. Frame the jet small against the Namsan tower. One small fast thing, one large still thing, 1.5 s.
5. **G5, the breath.** Put the stargazing hill at about 80% of runtime as a 3.5-4 s locked two-element frame (avatar plus sky), with the mix pulled down, then go to the final run.
6. **G6, exit through the lens.** Last world shot: the avatar or the train comes straight at the camera and blacks (or whites) out the frame. Cut to "Koo".

## 4. Minecraft official trailer (0:00-1:00, all of it)

Sheet: [dense 0:00-1:00](https://app.devin.ai/attachments/5d8a3581-e8da-4d15-8648-ee9b1c92babe/dense_0_60.jpg)

| Time | Dur | Picture | Notes |
|---|---|---|---|
| 0:00.0 | 7.0 | Fade from black to a block horizon. Sun rises 0:03-0:07 as a time lapse | Locked camera. Loudness steps at 0:05.5 and 0:06.5 |
| 0:07.5 | 3.0 | The player character, frontal, centered | The only "portrait" in the film |
| 0:10.5 | 3.0 | Wide, character walks across a field | Loudness step at 0:11.5 |
| 0:13.5 | 3.0 | Hill and terrain reveal | |
| 0:16.5 | 3.5 | Dark cave, a single torch | Near-black interlude. Loudness step at 0:16.0 leads the cut by about 0.5 s |
| 0:20.3 | 2.7 | **A wall rises block by block (time lapse)** | Locked camera, world changes |
| 0:23.3 | 3.0 | Hut at night, then a small house with a fence | |
| 0:26.3 | 3.7 | **A structure assembles block by block around a character who stands still on top** | Locked camera. The figure is the constant |
| 0:30.8 | 0.7 | Black blink | Loudness step at 0:31.0 |
| 0:31.5 | 3.0 | Castle, dissolve to mechanism | |
| 0:34.5 | 2.3 | **First-person minecart ride** | Only POV shot. Loudness step exactly at 0:34.5 |
| 0:36.8 | 3.2 | Village, a door | |
| 0:40.5 | 2.5 | Crafting interface | The only UI shot |
| 0:43.5 | 6.0 | Interior, then night creatures | Escalation |
| 0:50.0 | 3.5 | **Camera rises straight up through a forest canopy** | Loudness step at 0:49.9 |
| 0:53.5 | 6.5 | Logo fades on over the canopy, background fades to black at 0:57 | |

Findings:

- The camera is locked in about two thirds of shots. Scale and life come from **the world changing in front of a still camera** (sunrise, wall, structure), not from camera travel.
- One POV ride at 58% of runtime is the only fast shot, so it reads as a peak without any fast cutting.
- Audio accents lead or coincide with picture changes by 0 to 0.5 s. At 0:16 the sound darkens before the cave appears.
- It ends by rising, and the title arrives over the last world image.

Build for Koo:

1. **M1, the world assembles around a still figure.** This is our reveal that the world is one person's portfolio. Locked wide on the avatar standing on bare ground at Home. Over 4 s the town hall, music room, writing room, Go room and kitchen pop into place around the avatar in order of his life, each on a beat (8 beats at about 0.5 s). Implement by animating building group scale from 0 to 1 with overshoot, staggered, in a capture-only scene script. The avatar does not move.
2. **M2, sunrise time lapse on a locked frame.** Open the world section with 3 s of the sun clearing the edge of the Home island using the existing atmosphere uniforms driven at about 200x speed. Clouds from `Clouds.tsx` should visibly slide.
3. **M3, one POV ride only.** Reserve first-person for a single 2.5 s shot: front of the inter-island train on the viaduct, or the rowing shell bow. Do not use POV anywhere else.
4. **M4, sound darkens before the cut.** Start the subway tunnel rumble and Korean station announcement 0.5 s before the cut into the Korea subway.
5. **M5, rise out through leaves to the title.** See section 12, ending.

## 5. Evil Genius 2 cinematic trailer and making-of (strongest 0:00.8-0:52)

Sheets: [dense 0:00-1:22](https://app.devin.ai/attachments/f9158155-0a43-4b87-95f8-14741a12a6b3/dense_0_82.jpg), [dense 0:24-0:48 at 0.5 s](https://app.devin.ai/attachments/aeb21865-5dae-4bed-aa86-ce28b3659f7c/dense_24_48.jpg)

This is the closest structural match to our film: a stylized island seen whole, then a continuous descent through a public building into a hidden interior, ending in the game camera.

| Time | Dur | Picture | Camera and cut notes |
|---|---|---|---|
| 0:00.8 | 6.5 | **Whole island centered on open sea, then a fast low push over water to the beach** | Island fills about 35% of frame width at 0:01 and 100% by 0:03. Speed is highest over the water and bleeds off as the beach arrives. Birds cross frame at 0:02-0:03 |
| 0:07.3 | 0.9 | Palm fronds and rocks wipe across the lens | **Foreground foliage hides the cut** |
| 0:08.2 | 4.7 | Low pass along a white yacht | Camera continues the same screen direction (left to right) |
| 0:12.8 | 1.6 + 0.5 | Up and over the yacht deck | |
| 0:14.9 | 4.7 | Domed building, descend to its forecourt, settle behind a walking figure in a purple suit (0:17-0:18) | Move decelerates to walking pace by matching the character |
| 0:19.0 | 0.6 | A drinking glass fills the frame | **Refraction wipe**. The article confirms this glass was finished in comp |
| 0:19.6 | 4.1 | Interior wide, warm gold and red | Loudness jump at 0:22.1 |
| 0:24.8 | **22.5** | **Unbroken follow**: gaming table (0:24-0:26), a lamp passes close to lens (0:27.0), half orbit around the character (0:28-0:32), into a dark side corridor (0:33-0:38, frame near black), a scan with a red full-frame flash (0:40.5-0:44.5), doors part at 0:45.5 onto a bright corridor full of workers | Dark frames at 0:35-0:39 carry the palette change from warm gold to cold blue. Loudness jumps at 0:36.6 and 0:42.6 mark entering the corridor and the scan |
| 0:47.3 | 3.9 | High angle on the character inside | |
| 0:51.2 | 6.4 | Camera lifts to the isometric game view, logo at 0:55 | **The cinematic camera becomes the gameplay camera** |

From the CG Channel article (text read in full):

- The director proposed "most of the trailer presented in a single camera move with wide lenses" from island to casino to lair "with some smart transitions to make everything gel". The references were spy film openings and speed-ramp editing.
- Camera moves were blocked by the director in Unreal first and handed over as a camera file, so "the artists were using a camera move approved by the director right from the start".
- The opening shot was "our biggest challenge". The game model was the base, re-dressed with scattered vegetation and crowd.
- The island flythrough was split into multiple renders and rebuilt with deep compositing because "it wasn't obvious where to make the separations". The team called the island and the casino the two "tricky long shots".
- Each villain has a brand colour used as that character's lighting key.
- Team peaked at 16 artists over six months. We cannot match that with asset work, so we take the camera grammar only.

Findings:

- The "single move" is at least six shots. The joins are: foliage wipe (0:07.3), an object filling the lens (0:19.0), and near-black frames (0:35-0:39). All three are cheap in a real-time engine.
- Speed profile: fast over empty space (water), slow when there is detail to read (forecourt, casino). The camera adopts a character's walking speed to decelerate naturally.
- The exterior is high key and blue. The interior is low key and warm. The hidden space is cold blue then clinical white. Three lighting states mark three depths.
- Wide lens throughout. Close foreground objects (lamp, table, fronds) pass within what looks like a metre of the lens to sell speed and depth.

Build for Koo:

1. **E1, the three-join descent (our signature shot, 14-18 s).** Start wide on the Home island floating whole in sky (island about one third of frame width). Push in fast across open air, crossing the viaduct. Join 1: a tree canopy from `foliage.ts` wipes the lens. Arrive low along the village street at villager walking speed behind one NPC. Join 2: the NPC opens the movie theater door, the door fills the frame. Inside, travel down the aisle toward the screen. Join 3: the theater screen is white, push until it fills the frame, and that white is the portfolio page (see P1 in section 12). Build each segment as its own capture with matched exit and entry velocity vectors, then stitch on the wipe frames.
2. **E2, previs as camera files.** Follow the article's workflow: block every move as a keyframed camera path (position, look-at, FOV per keyframe in a JSON under `film/`) and review at low resolution before any final capture. Lock paths before lighting passes.
3. **E3, three depths, three lights.** Sky exterior: high key blue and white. Village street: warm afternoon. Interior (theater, music room, Go room): low key with one warm practical. Apply across all exterior to interior moves so depth always reads as a light change.
4. **E4, pass something close.** On every travelling shot place one object within 1-2 m of the lens path: a lamp post, a viaduct cable, a stadium flag, a subway pillar, the boathouse oar rack. With a 20-24 mm equivalent FOV this is what makes the speed readable.
5. **E5, cinematic camera hands off to the play camera.** Once in the film (about 60-70%), end a move by settling into the actual third-person follow camera behind the avatar for 1.5 s as he starts walking. It is the proof that this is a real explorable place, without showing any interface.
6. **E6, island colour keys.** Give each island a brand hue used for its light and for the cut-in flash: Home warm amber, Stanford cardinal red with green, Korea neon cyan and magenta at night. This mirrors the villain colour keys.

## 6. Cities: Skylines Parklife (0:00-0:30.3)

Sheets: [shots](https://app.devin.ai/attachments/18c68034-9aad-4c56-ae03-2dd799061e50/sheet_shots_1.jpg), [dense 0:00-0:50](https://app.devin.ai/attachments/4db1dc20-eb1f-4bb6-bc99-98d39cd6ce2a/dense_0_50.jpg)

| Time | Dur | Picture | Notes |
|---|---|---|---|
| 0:00.7 | 3.1 | Publisher logos over a harbour aerial | Logos share the first shot instead of costing time |
| 0:03.8 | 2.4 | Low glide along a forest path | Camera at head height. People-scale after city-scale |
| 0:06.2 | 2.4 | Orbit around a park, headline text | |
| 0:08.6 | 2.5 + 2.1 | Two more aerial orbits with text | Steady 2.4 s cadence, five shots in a row |
| 0:13.2 | 1.13 x 4 | Four interface flashes | Cadence halves exactly |
| 0:17.9 | 2.5 | Top-down plaza | Reset |
| 0:20.4 | 2.4 | Daytime landmark | |
| 0:22.8 | **7.5** | **Night. One continuous flight under and through a ferris wheel and along a coaster while 13 feature words flash at about 0.5 s each** | The only long shot, the only night shot, and the place where information density peaks |
| 0:30.3 | 19.8 | End card | 40% of runtime |

Goodtimes Studio page text (read): the film was shot with a custom camera rig inside the game, "directed like live action" with every angle, lens choice and move blocked, and the stated principle is experience before explanation with no feature checklist.

Findings:

- A fixed 2.4 s cadence gives a toy-like, calm, "diorama" feeling. Halving it for exactly four shots is enough to signal escalation.
- The night ride pass uses rotating, lit geometry (wheel spokes) as moving foreground. A simulation world reads as alive when something in frame is turning on its own.
- The end card is far too long for our purpose.

Build for Koo:

1. **P-A, fly through a turning structure at night.** Korea island at night: one 6-7 s move that passes under the Han River bridge deck, between its cables, and rises past the Namsan tower with city lights below. If any rotating element exists or is cheap to add in a capture-only scene (stadium floodlight sweep, subway train passing under the bridge), time it to cross the lens.
2. **P-B, hold one cadence then halve it.** In the montage, hold 4 beats per shot for five shots, then 2 beats per shot for four shots, then the long shot.
3. **P-C, end card budget.** Cap the closing "Koo" at 4-5 s on screen (5% of a 90 s film), not 20 s.

## 7. Zelda: Tears of the Kingdom Trailer 3 (strongest 0:01.7-0:56 and 2:43-2:51)

Sheets: [dense 0:00-1:10](https://app.devin.ai/attachments/980e9aa8-0596-417b-b557-d0bed549acfa/dense_0_70.jpg), [dense 1:36-2:56](https://app.devin.ai/attachments/4a2e19c8-cf2a-44f8-bc16-ce05f5d0684c/dense_96_176.jpg), [dense 2:56-3:52](https://app.devin.ai/attachments/162c358d-c32e-4be4-99ea-b0e2b4b18fbd/dense_176_232.jpg)

This is the sky island reference. The whole opening minute is four shots.

| Time | Dur | Picture | Camera and cut notes |
|---|---|---|---|
| 0:01.7 | **15.8** | Black, then inside cloud with no horizon (0:04-0:11), then the camera breaks out at 0:12-0:13 to a sunrise over a cloud sea with the edge of a floating island at frame left | 7 s of pure cloud interior. The reveal is earned by withholding the horizon. Near silence 0:00.7-0:02.3 |
| 0:17.5 | 5.5 | Sky island with golden trees. A much larger floating mass sits in haze behind it | Two islands at two haze depths give the distance |
| 0:23.0 | 4.9 | One golden tree, low angle | From landscape to one object. Almost static |
| 0:28.0 | **22.9** | **Empty blue sky and a curved horizon. The hero drops into frame from the top at 0:29. Camera rolls about 90 degrees, ruins on the underside of an island rush past at 0:31-0:33, cloud whiteout at 0:33.5, the fall continues, logo fades on over the fall at 0:38.5 and off at 0:45.5, glider opens 0:47-0:50** | The logo is 7 s inside a moving shot. The roll makes the horizon vertical, which reads as speed. The island underside is the only scale reference and it is on screen for 2 s |
| 0:50.9 | 3.4 | Bright green field, tiny figure lands and runs | Cut from blue to saturated green. Figure is under 3% of frame height |
| 0:54.3 | 1.9 | Village with residents | First inhabitants at 0:55 |

Later: 1:49.7-1:51.7 full black with near silence, then a slow dark hall. 2:10-2:43 gameplay montage at 1.3-1.9 s per cut. **2:43 white flash, then 2:44-2:50 a 7.1 s close-up of hands in near silence (2:45.6-2:47.7), then a loudness slam at 2:47.6 into the red antagonist sequence.** 3:11-3:13 flash cuts of 0.3-0.5 s. Logo 3:22.7 for 15 s. **Post-title stinger 3:37.7-3:44.3: a small lone figure, camera pulling back.**

Findings:

- **Withhold the horizon.** Seven seconds inside cloud before the first vista. When the frame opens, the world feels larger than any establishing shot could make it.
- **Islands need a second island behind them.** At 0:17.5 the near island is crisp and the far one is two or three stops paler. The eye computes distance from the haze step.
- **Vertical travel sells height.** The 22.9 s fall never shows the ground until the cut at 0:50.9. Height is communicated by duration.
- **Title over motion**, removed before the move ends, so the film does not stop for it.
- **Silence then slam** at 2:45-2:47 is the largest dynamic contrast in the piece and it sits at about 70% of runtime.
- **A quiet stinger after the title** (6.6 s) re-opens the world.

Build for Koo:

1. **Z1, cloud interior open.** After the paper rip, spend 2.5-3 s inside white cloud (white page becomes white cloud, see P1) with only wind, then break out to the three islands at sunrise. Use the existing cloud system with the camera placed inside a dense bank, fog colour matched to the page white `#fff` and ramped down.
2. **Z2, three islands at three haze depths.** For the first full reveal, frame Home near and crisp, Stanford mid with about 35% atmospheric fade, Korea far with about 65% fade and only the Namsan tower and bridge silhouettes readable. Adjust the fog uniforms in `atmosphere.ts` per shot in the capture scene. Add small moving references at each depth: train on the viaduct (near), jet (mid).
3. **Z3, the fall as the travel shot.** One 8-10 s vertical move: camera starts above Stanford at jet altitude looking at the horizon, rolls 60-90 degrees and drops past Hoover Tower's top (scale reference for 1.5 s), through a thin cloud layer (whiteout hides a cut if needed), and flares out low over the rowing course as the shells race. This replaces a conventional establishing shot of Stanford.
4. **Z4, land small on saturated colour.** End a descent with a cut to the avatar under 5% of frame height on the brightest green in the world (golf green or the stadium pitch).
5. **Z5, silence then slam at about 70%.** Before the Korea night section: 1.5 s of near silence on a close detail (hands on the Go board placing a stone, or the photo booth curtain), the stone click is the only sound, then the full mix slams in on the cut to neon Seoul.
6. **Z6, the stinger.** After the final "Koo", do not add a stinger with text. If the director wants a post-title beat, use 3 s of the avatar small on the stargazing hill with the camera pulling back, then cut. No date, no call to action.

## 8. Forza Horizon 5 announce trailer (strongest 0:00.9-0:42.5 and 1:21-1:50.6)

Sheets: [shots](https://app.devin.ai/attachments/a4bb9e9b-75d4-4a19-83f6-4167f6af6b2e/sheet_shots_1.jpg), [dense 0:00-0:40](https://app.devin.ai/attachments/0b14ff5f-5aae-489c-a69d-1f03f4c6678f/dense_0_40.jpg), [dense 1:24-1:56](https://app.devin.ai/attachments/ecbc918c-3b52-4f1c-a2e7-26e490863c0f/dense_84_116.jpg)

| Time | Dur | Picture | Camera and cut notes |
|---|---|---|---|
| 0:00.9 | 4.8 | Sea arch and rocks, low over water | Slow lateral drift. No vehicle, no person |
| 0:05.7 | 2.0 | Palms from below | |
| 0:07.7 | 2.3 | Jungle with light shafts | Loudness lift at 0:07.0-0:07.5 lands on this cut |
| 0:10.0 | 3.1 | Scrub plain, volcano on the horizon | The volcano is planted here and paid off at 1:39 |
| 0:13.1 | 2.6 | Swamp | |
| 0:15.7 | 2.7 | Canyon | |
| 0:18.4 | 3.8 | Flowering cactus field | |
| 0:22.2 | 2.7 | Rock and palm | Eight biomes in 24 s, average 3.0 s, all slow drift |
| 0:24.9 | 2.9 | **Macro of a red body panel** | First man-made thing, and it is a detail, not the car |
| 0:27.7 | 1.5, 1.4 | More car details | Shots shorten: 2.9, 1.5, 1.4, 0.9 |
| 0:30.6 | 0.9 | Whole car from behind | |
| 0:31.5 | 1.1 | The car tiny in dunes | Detail to whole to tiny in 6.6 s |
| 0:32.7 | 1.7 | A truck drops down church steps | |
| 0:34.4 | 2.4 | **The truck passes the lens and fills the frame with blur**, then a high follow down a town street | Vehicle body as a wipe |
| 0:39.3 | 3.2 | Eight cuts of 0.2-0.7 s around one corner | Fastest run in the film, followed by a 2.1 s release |
| ... | | | |
| 1:21.1 | 12 | Cars drive into a dust storm wall. Cockpit view at 1:25. **The frame is solid orange at 1:32-1:33.5** | Weather as a wipe |
| 1:34.0 | 3.5 | A palm trunk crosses the lens, jungle track | Second wipe, opposite palette (green after orange) |
| 1:37.5 | 1.9 | Snow track | Third palette in 4 s |
| 1:39.4 | **11.2** | **Aerial pulling back over a smoking crater, a car tiny on the rim. Clean for 4.5 s, then the logo sits on the same shot until 1:50.6** | The volcano from 0:10. Near silence 1:49.8-1:50.7 before the platform sting |

Findings:

- **24 seconds with no protagonist** and it works because each shot is a different biome with a different light, each about 3 s, each with slow parallax.
- **Introduce the hero by its smallest detail**, then widen: detail, whole, tiny in landscape. Three shots give three scales.
- **Plant and pay off a landmark.** The volcano is on the horizon at 0:10 and is the final image at 1:39.
- **Full-frame colour as a wipe** (dust at 1:32, blur at 0:34.4, a trunk at 1:34) lets the edit jump biomes without a visible cut.
- The logo rests on a still-moving aerial with the hero tiny in it.

Build for Koo:

1. **F1, the biome roll call, people-free.** In the first world block run six 2.5 s slow-drift shots with no avatar: Home rooftops, stadium upper deck from below, Stanford palm-lined approach to Hoover Tower, boathouse water, palace roofline in Korea, Han bridge from water level. Avatar appears only after these.
2. **F2, introduce Koo by detail.** First avatar shot is a macro (hand on a piano key in the music room, or a pen in the writing room) for 2.5 s, then a full-figure medium at the town hall for 1.5 s, then the avatar tiny on the island edge for 1 s.
3. **F3, plant and pay off.** Put the stargazing hill, small, on the horizon of an early Home wide at about 0:12. Make it the location of the final image.
4. **F4, wipes from the world.** Train passes the lens and fills the frame (viaduct, cut to Stanford). A cloud bank whiteout (cut to Korea). A subway train's side sliding across frame (cut from platform to street). The paper rip is reserved for the opening and closing only.
5. **F5, title over the pull-out.** Final shot: aerial pulling back from the stargazing hill with the avatar tiny, all three islands entering frame over 5 s, "Koo" resolves over the still-moving shot.

## 9. Super Mario Odyssey (strongest 0:01.7-0:56)

Sheet: [dense 0:00-1:20](https://app.devin.ai/attachments/7cbfe190-f84c-4d01-a1c8-6e57ef8b5b60/dense_0_80.jpg)

| Time | Dur | Picture | Notes |
|---|---|---|---|
| 0:01.7 | **14.1** | A realistic-proportioned city. Camera cranes down from billboards and towers to an empty street with taxis | No hero for 14 s. Reads as a different, ordinary product |
| 0:15.8 | 2.7 | Street, a manhole. Near silence 0:16.5-0:18.3 | The quiet is the setup |
| 0:18.5 | 8 | **The hero bursts out of the manhole** (loudness jump at 0:18.5), hangs against the sky, lands and poses to 0:26 | The stylized character invades the plain world on the hit |
| 0:26.5 | 9.5 | Runs through the city, pedestrians, taxis | 1.8-3.3 s cuts |
| 0:36.0 | 6 | Climbs a tower, rooftop wide of the whole city at 0:42 | Ground to roof inside the montage |
| 0:42.9 | 6.2 | **A hat-shaped airship lifts off** | The travel vehicle. It returns at 1:18 |
| 0:49.0 | 6.5 | Red desert kingdom | Palette: red and orange |
| 0:56.0 | 13 | Dark green forest kingdom | Palette: deep green, low key |
| 1:09.0 | 9 | Pastel food kingdom | Palette: pink and yellow |
| 1:18.0 | 2 | Airship again | Vehicle as chapter mark |

Findings:

- **A plain place, then a pattern break.** The opening withholds the brand for 16.8 s, then pays it off with one jump on one audio hit.
- **Each kingdom gets one uninterrupted block** of 6-13 s with its own palette, and the same vehicle shot separates the blocks.
- Crowds of pedestrians at a different art style than the hero make the place feel inhabited without any of them being characters.

Build for Koo:

1. **S1, plain page first, then the break.** The film's plain place is the white 2D portfolio page. Hold it clean for 3-4 s with near silence. The paper rip is our manhole: put the largest transient of the first 20 s exactly on the rip.
2. **S2, vehicle chapter marks.** Use the inter-island train (Home to Stanford) and the jet (Stanford to Korea) as 2 s chapter marks between island blocks. Same framing each time (three-quarter front, vehicle moving left to right) so the audience learns the code.
3. **S3, one block per island.** Do not intercut islands until the final 10 s run. Home block warm, Stanford block bright and athletic, Korea block night neon. Intercut only in the finale, where the GTA palette rule (G2) takes over.
4. **S4, villagers as crowd.** In at least three wides have 5+ NPC villagers crossing frame on different vectors (town hall square, stadium concourse, subway platform).

## 10. Microsoft Flight Simulator E3 2019 announce trailer (0:12.0-1:32.5)

Sheets: [shots](https://app.devin.ai/attachments/51fbec5d-9163-4dfc-9862-edb2c8fc5d67/sheet_shots_1.jpg), [dense 0:00-1:45](https://app.devin.ai/attachments/f077222b-03e2-453f-9155-7d2db8e01ec5/dense_0_105.jpg)

This is the cleanest example of cutting on a grid. Detected cut lengths fall on exactly three values: **3.73 s, 1.87 s and 0.93 s** (ratio 4:2:1, consistent with a bar of about 3.73 s, roughly 64 BPM felt in four or 128 BPM felt in eight).

| Time | Dur | Picture | Notes |
|---|---|---|---|
| 0:00.0 | 12.0 | Platform logo, near silence 0:01.2-0:11.9 | Loudness arrives at 0:11.5, half a second before picture |
| 0:12.3 | 4.4 | Inside warm cloud, then breaking out above a cloud deck | Same "withhold the horizon" open as Zelda, in 4 s instead of 11 |
| 0:16.7 | 7.3 | Snow peaks at dawn, slow forward | 2 bars. The only shot longer than one bar until the logo |
| 0:24.1 | 3.7 x 4 | City skyline at sunset, aircraft in a hangar doorway, propeller close-up, airport wide | One bar each. The hero object arrives at 0:27.8, framed by a doorway |
| 0:38.9 | 1.9 x 7 | Cockpit, top-down over a runway, landing gear, city through a window, island at sunset, helicopter interior, salt flat | Half bar each. Alternates interior with exterior |
| 0:51.8 | 0.9 x 3 | Reef from above, hills, crater | Quarter bar each, three top-down textures |
| 0:54.6 | 1.9 | Storm cell | |
| 0:56.4 | 0.3 + 0.7 | **Aircraft in darkness, then lit by a lightning flash** | The only sub-beat cut, placed on a white flash |
| 0:57.4 to 1:28.7 | 0.9-1.9 mostly, with 3.7 s holds at 1:04.8 and 1:12.1 | Landmarks: pyramids at 1:02.8, a bridge in fog at 1:04.8, a stadium at 1:09.4 | The 3.7 s holds land every 8 s or so as rests |
| 1:28.7 | 1.7 + 2.1 | Two aircraft over islands, then a cockpit facing the sunrise | Ends where it began: above cloud at sun level |
| 1:32.5 | 7.0 | Logo on black. Near silence 1:38.1-1:39.3 | |

Findings:

- Cut length is a rhythmic instrument with only three note values. The trailer feels expensive partly because nothing is cut "off grid".
- **Interior and exterior alternate as a pair**: a cockpit view through glass, then the thing seen through the glass from outside. The window frame is the scale reference.
- **Top-down texture shots** (reef, crater, runway) at 0.9 s work as percussion between horizon shots.
- Recognisable landmarks get the long note values.

Build for Koo:

1. **X1, cut on a three-value grid.** Pick the track first, derive bar length B, and allow only B, B/2 and B/4 as shot lengths in the montage (for a 120 BPM track: 2.0, 1.0, 0.5 s; for 96 BPM: 2.5, 1.25, 0.625 s). Long shots are whole multiples of B. Put this as a rule in the edit decision list.
2. **X2, window pairs.** Three inside then outside pairs: jet cockpit view of the Korea skyline then the jet seen from Namsan tower; train window view of the viaduct then the train seen from below; subway car window then the platform.
3. **X3, top-down percussion.** Three 0.5 s straight-down shots in a row: basketball court lines, the Go board grid, the rowing lanes. All are graphic grids, all read in half a second, and all three are personal.
4. **X4, landmarks get the long notes.** Hoover Tower, Namsan tower, the stadium and the town hall each get a full bar. Rooms and activities get half bars.
5. **X5, flash cut.** One sub-beat cut only, on a white flash: the photo booth strobe in Korea. Frame 1 dark booth, frame 2 flash, cut on the flash to the next location.

## 11. Minecraft Legends announce trailer (strongest 0:14.5-0:32 and 1:26-1:37)

Sheets: [dense 0:00-2:12](https://app.devin.ai/attachments/5154b5db-520a-4619-9a26-276dea86b126/dense_0_132.jpg), [dense 0:14-0:32 at 0.5 s](https://app.devin.ai/attachments/24e26a3a-f36a-4f86-9371-97dd90b89cc3/dense_14_32.jpg), [dense 1:26-1:38 at 0.5 s](https://app.devin.ai/attachments/7d57c85b-1ab1-4bfc-ba76-72a16376bd8c/dense_86_98.jpg)

This is the single most useful reference for our paper-rip transition, because it enters its world through a printed page and later leaves and re-enters through one.

| Time | Dur | Picture | Camera and cut notes |
|---|---|---|---|
| 0:00.7 | 13 | Text cards on grey, then black. Near silence 0:10.1-0:10.9, loudness jump at 0:11.0 | |
| 0:14.5 | 3.5 | Night village street, moon centered, slow push | Symmetric, cold blue. Near silence again at 0:17.2-0:17.8 |
| 0:18.0 | 4.3 | Interior: a villager reading at a desk by a fire | Cut lands on a loudness jump at 0:18.0. Warm orange against the blue exterior. Almost static |
| 0:22.3 | 3.2 | **Over the shoulder onto an open book. Push toward a small grey-blue illustration on the right page (0:23-0:24.5). The illustration gains colour and light, and at 0:25.0 it has become a hole with ragged white edges through which the green world is seen** | The push accelerates for the whole shot. The picture inside the frame is already moving before the camera reaches it. Loudness jump at 0:22.5 |
| 0:25.5 | 2.6 | High aerial of a green valley with a village, same composition as the illustration | **Match of composition** between drawing and world, so the move reads as continuous. A dark tree in the right foreground gives depth |
| 0:28.1 | 3.2 | Low in a flower field, sideways drift, creatures in the mid ground | Altitude drops from aerial to knee height in one cut |
| 0:31.3 | 5.3 | Villagers at eye level | Inhabitants last |
| ... | | | |
| 1:22.3 | 6.8 | Wide: a dark mountain fortress on a green plain, shadow spreading | |
| 1:29.1 | 3.7 | **The same landscape, then at 1:32.0 it freezes into a grey print with a white border, the camera pulls back and it is an illustration on a page (1:33.0)** | The world becomes paper again by losing colour first, then gaining a border, then gaining the page |
| 1:33.2 | 0.4 + 0.4 | Page turn as a blur | |
| 1:33.6 | 3.3 | A new grey illustration. A light burst opens from its centre at 1:34.5-1:35.5 and the frame is in colour, in the world, by 1:35.5 | Second entry uses light instead of a tear, and takes 1.5 s instead of 3 s |
| 1:50.8 | 21 | Logo cards | |

Findings:

- **Order of operations for entering a page**: (1) the page is shown in a physical context, (2) the camera commits to one rectangle on it, (3) that rectangle starts to move and gain colour while still flat, (4) the edges break, (5) the first world shot repeats the rectangle's composition. Each step is under one second.
- **Order for leaving**: colour drains, a border appears, the camera pulls back to show the sheet. It is the same five steps reversed, and it is faster.
- The second entry is half the length of the first. The audience has learned the device.
- The interior before the book is static and warm. The world after it is bright, green and moving. The transition is also a light and motion change.

Build for Koo:

1. **L1, enter through one rectangle on the page.** On the white portfolio page, the camera does not rip the whole page at once. It pushes toward one project thumbnail or the "Koo" wordmark for 1.5 s, the thumbnail starts to show moving sky inside its bounds while still flat, then the paper rip tears outward from that rectangle. Build as a capture-only layer: the page rendered as a plane in front of the R3F canvas with a masked window showing the live world, mask edge animated with the existing paper-rip geometry.
2. **L2, match the first world frame to the thumbnail.** The thumbnail artwork on the page should be a desaturated still of the exact first world composition (three islands, Home near). After the rip the camera is already in that composition.
3. **L3, leave by draining colour, then border, then page.** For the ending: the final pull-out of the three islands desaturates over 1 s, a white border closes in to make it a thumbnail, the camera pulls back to the white page, and "Koo" is the wordmark that was always on that page. This closes the loop with the first frame and needs no added text.
4. **L4, a shorter second entry.** If the film uses a mid-film page beat (optional), make it 1.5 s with a light burst rather than a full rip. Suggested use: a Go board diagram on paper in the Go room becomes the real board from above.
5. **L5, warm still room before the bright world.** If the director wants a human cold open before the page, use the writing room: one static 3 s shot, warm lamp, a sheet of paper on the desk. The sheet is the portfolio page. This gives the page a physical context, which is step 1 above.

## 12. Ratchet & Clank: Rift Apart announcement trailer (strongest 0:56-1:36)

Sheets: [dense 0:00-2:20 at 2 s](https://app.devin.ai/attachments/5d7b880d-adaa-4630-8ebc-f1fb2d885445/dense_0_140.jpg), [dense 0:56-1:36 at 0.5 s](https://app.devin.ai/attachments/e95898ff-1285-48df-9d5b-cb839ce5ea11/dense_56_96.jpg)

Inspected more lightly than the others: one 2 s sheet for the whole trailer and one 0.5 s sheet for the rift run. The scene detector found only 30 cuts in 2:21 because the rift run hides its joins inside full-frame purple, so the times below are read from the 0.5 s sheet and are good to about 0.5 s.

Whole-trailer shape: logos to 0:10, a quiet jungle with small creatures and no hero 0:11-0:27, hero by close-up 0:27-0:31, wide of the place 0:31-0:37, a second character 0:37-0:41, first rift opens 0:44, combat 0:48-0:55, the rift run 0:56-1:36, combat 1:36-1:49, black at 1:50, a quiet coda 1:52-2:10, title 2:11.

The rift run, five worlds in 40 s with the character always in the same place in frame:

| Time | Dur | Picture | Notes |
|---|---|---|---|
| 0:56.0 | 7.0 | World 1: warm jungle at sunset. Chase camera behind the character, low, travelling forward fast. A small purple portal is visible ahead from 0:59.5 and grows | **The destination is on screen for 3.5 s before it is reached** |
| 1:03.0 | 2.5 | Portal fills the frame (1:03.0), shards of the next world tumble past (1:03.5-1:04.5), portal ring again from the inside (1:05.0) | The join. Full-frame saturated purple for about 2 s. The character silhouette stays centred through it |
| 1:05.5 | 5.0 | World 2: night city, blue and cyan, rail grind. Next portal visible from 1:06.0 | Opposite palette and opposite time of day to world 1 |
| 1:10.5 | 2.5 | Portal, shards, portal | Same three-step join |
| 1:13.0 | 5.0 | World 3: bright white and aqua, water surface, daylight | Lightest world placed in the middle |
| 1:18.0 | 2.5 | Portal, shards, then a brown blur at 1:20.0 | Exit is disguised as a close pass of a rock surface |
| 1:20.5 | 5.5 | World 4: orange canyon, riding a winged creature. Portal visible from 1:24.0 | The vehicle changes, the direction of travel does not |
| 1:26.0 | 2.0 | Portal, a flat magenta frame at 1:26.5, shards, portal | |
| 1:28.0 | 4.5 | World 5: dark green and teal corridor city, flying down a street between walls | The narrowest space is last, which makes it feel fastest |
| 1:32.5 | 2.0 | Portal, shards | |
| 1:34.5 | | Arrival: the character falls into a red and teal dock at night and the run stops | First static camera in 40 s |

Findings:

- World dwell times are 7.0, 5.0, 5.0, 5.5 and 4.5 s. Joins are 2.0-2.5 s each. The viewer gets a longer first world to learn the rule, then a steady rate.
- **Screen direction and subject position never change.** The character is centre frame, seen from behind, moving into the screen in all five worlds. Only palette, time of day, vehicle and the width of the space change. That is why five unrelated places read as one move.
- **Each destination is announced.** The next portal is visible as a small bright shape 2-4 s before the camera reaches it, so every join is anticipated rather than sprung.
- **The join has three parts**: ring fills the frame, a second or so of tumbling fragments that show pieces of the next place, ring again. The middle part is where the capture swap happens.
- Adjacent worlds are complementary colours (orange to blue, blue to white, white to orange, orange to teal).
- The loudness envelope is flat across the whole run (about -17 to -20 dB every second), so I cannot say anything about hits on the joins from the numbers.

Build for Koo:

1. **R1, the three-island run on one screen direction.** A 20 s version of the rift run as the film's peak: avatar centre frame from behind, moving into the screen the whole time. Home street at golden hour (6 s), join, Stanford rowing lane at midday seen from the stern of the boat (5 s), join, Korea subway tunnel or Han river bridge at night (5 s). Three captures with the same follow-camera offset (same distance, height and field of view) so the avatar does not jump at the joins.
2. **R2, paper as our portal.** Our join material already exists: the paper rip. A ragged white-edged tear grows from a point ahead of the avatar, fills the frame, torn paper fragments carrying glimpses of the next island tumble past for 1 s, and the tear opens onto the next island. This replaces purple energy with the film's own motif and ties the middle of the film to its first cut.
3. **R3, announce each join.** Place the tear in the world 2-3 s before the avatar reaches it: a small white rectangle hanging at the end of the Home street, at the finish line of the rowing course, at the end of the subway tunnel. The viewer sees where the shot is going.
4. **R4, change the vehicle, not the direction.** On foot at Home, in the boat at Stanford, on the train or jet for Korea. Same heading into the screen each time.
5. **R5, narrowest space last, then stop.** End the run in the subway tunnel (walls close on both sides read as speed), then exit to a locked wide of the Korea skyline. The first static frame after 20 s of motion is the rest.
6. **R6, widest dwell first.** Give Home 6-7 s and the later islands 5 s each, so the rule is learned before the pace settles.

## 13. Synthesis: a 90 second skeleton built from the references

Timings assume 120 BPM (bar B = 2.0 s). Scale all values with the chosen track. Text on screen is only "Koo" at both ends.

| Time | Dur | Beat | Picture | Source technique |
|---|---|---|---|---|
| 0:00.0 | 4.0 | **P1, plain page** | White 2D portfolio page, the word "Koo" in black, perfectly still. Room tone only | Mario 0:01.7-0:16 (plain place first), GTA 0:00-0:02.7 (silence before the first image) |
| 0:04.0 | 1.0 | Rip | The camera has been creeping toward one thumbnail (L1). The paper rips outward from it on the first big transient. Through the tear: white | Mario 0:18.5 (the break on the hit) |
| 0:05.0 | 3.0 | Cloud interior | Camera inside white cloud, page white becomes cloud white, wind only, no horizon | Zelda 0:04-0:11, Flight Simulator 0:12.3 |
| 0:08.0 | 6.0 | Break out | Out of the cloud at sunrise: three islands at three haze depths, train on the viaduct, jet contrail. Slow push | Zelda 0:12-0:23, EG2 0:00.8 |
| 0:14.0 | 12.0 | Biome roll call | Six people-free shots, one bar each, slow drift, light flips each cut (F1 list) | Forza 0:00.9-0:24.9, GTA palette rule |
| 0:26.0 | 16.0 | **The descent** | E1: push across open air to Home, canopy wipe, street behind a villager, theater door, down the aisle. Ends on M1 instead of the screen if the director prefers: the camera settles into a locked wide and the Home buildings assemble around the still avatar on eight beats | EG2 0:00.8-0:47, Minecraft 0:26.3 |
| 0:42.0 | 4.0 | Koo by detail | Piano key macro (2.0), full figure (1.0), tiny on the island edge (1.0) | Forza 0:24.9-0:32.6 |
| 0:46.0 | 2.0 | Chapter mark | Train passes the lens and fills frame | Mario airship, Forza 0:34.4 |
| 0:48.0 | 10.0 | Stanford block | Z3 fall past Hoover Tower flaring out over the rowing race (6.0), then half bars: gym, basketball from above, skate park, lab room | Zelda 0:28-0:51, Flight Simulator grid |
| 0:58.0 | 2.0 | Chapter mark | Jet, same framing as the train | Mario |
| 1:00.0 | 1.5 | Silence | Go stone placed, or photo booth curtain, near silence | Zelda 2:45.6 |
| 1:01.5 | 9.5 | Korea block | Slam into neon night. P-A move under the Han bridge and up past Namsan tower (6.0), subway platform with announcement, photo booth flash cut (X5), Cognition office window | Parklife 0:22.8, Zelda 2:47.6 |
| 1:11.0 | 8.0 | Finale run | All three islands intercut at half and quarter bars, top-down percussion (X3), window pairs (X2). Alternative for this slot and part of the two island blocks: the R1 run, one screen direction through all three islands joined by paper tears. Ending with the avatar entering the play camera (E5) | GTA 1:00-1:12, Flight Simulator 0:51-1:28, Forza 0:39.3 |
| 1:19.0 | 4.0 | The breath | Stargazing hill, locked, avatar and sky, mix pulled down | GTA 1:12.9 |
| 1:23.0 | 7.0 | Pull out and title | Camera lifts from the hill up through leaves and back until all three islands are in frame. The image drains of colour, gains a white border and becomes a thumbnail on the page (L3). "Koo" resolves while the camera is still moving, holds 4 s | Minecraft 0:50-0:57, Forza 1:39.4, Zelda logo over motion, Minecraft Legends 1:29-1:33 |

Total 1:30. End card share about 5%.

## 14. Ranked buildable ideas

1. **The three-join descent (E1).** One 14-18 s "single" move from the whole island to a seat in the movie theater, built from three captures joined on a canopy wipe, a door filling frame and a white screen. Evidence: EG2 0:00.8-0:47.3.
2. **White page to white cloud to world (P1 + Z1).** Hold the plain page for 4 s, rip on the first transient, stay inside white cloud for 3 s, then break out to three islands at three haze depths. Evidence: Mario 0:01.7-0:18.5, Zelda 0:01.7-0:17.5.
3. **The world assembles around a still Koo (M1).** Locked camera, buildings pop in around the motionless avatar on eight beats. This is the "it is one person's portfolio" reveal without any text. Evidence: Minecraft 0:20.3 and 0:26.3.
4. **Light flips on every cut (G2).** No two adjacent montage shots share island, time of day or dominant hue. Evidence: GTA 0:18.4-0:41.5.
5. **Cut only on B, B/2 and B/4 (X1).** Evidence: Flight Simulator's 3.73, 1.87, 0.93 s grid.
6. **People-free biome roll call before the avatar appears, then introduce Koo by a macro detail (F1 + F2).** Evidence: Forza 0:00.9-0:32.6.
7. **The fall past Hoover Tower (Z3).** A rolling vertical drop that flares out over the rowing race, 6-10 s. Evidence: Zelda 0:28.0-0:50.9.
8. **Vehicle chapter marks and wipes (S2 + F4).** Train and jet in identical framing separate the island blocks, and the train body wipes the lens. Evidence: Mario 0:42.9 and 1:18, Forza 0:34.4 and 1:32.
9. **Silence then slam into Korea night (Z5), and a 4 s breath on the stargazing hill before the end (G5).** Evidence: Zelda 2:45.6-2:47.6, GTA 1:12.9-1:16.6.
10. **Plant the stargazing hill early, end on it, and put "Koo" over the still-moving pull-out with a 4-5 s card (F3 + F5 + P-C).** Evidence: Forza 0:10 and 1:39.4, Minecraft 0:50-0:57, Parklife as the counterexample.

11. **Enter and leave through one rectangle on the page (L1 + L2 + L3).** Push to a thumbnail whose artwork is a grey still of the first world frame, let it start moving, rip outward from it. At the end reverse it: drain colour, add border, pull back to the page. Evidence: Minecraft Legends 0:22.3-0:25.5 and 1:29.1-1:33.0.
12. **Three islands on one screen direction with paper tears as portals (R1 + R2 + R3).** Avatar centre frame from behind throughout, each tear visible 2-3 s ahead. Evidence: Ratchet & Clank 0:56-1:36.

Items 1, 2, 3, 11 and 12 are the ones that are specific to this film. Items 4, 5 and 8 are rules that cost nothing and should be adopted regardless.

## 15. What not to copy

- Parklife's 20 s end card and on-picture feature words. Our rules forbid added text anyway.
- GTA's phone-video montage (0:41.5-0:59.5). It depends on a satirical social layer we do not have, and interface frames conflict with "no browser chrome".
- Minecraft's crafting interface shot (0:40.5) and EG2's gameplay middle with banners. No interface in our film.
- Zelda's 3:54 length and villain turn. We take the first 56 s and the silence device only.
- Forza's eight 0.2 s flash cuts in a row. At our stylized level of detail, shots under about 0.5 s will not read. Use one flash cut (X5).

## 16. Attachments (contact sheets, not committed)

All sheets are frames from my private capture of authorized browser playback, used for analysis and review only.

| Reference | Sheet | URL |
|---|---|---|
| GTA VI | shots | https://app.devin.ai/attachments/7553312f-6bb0-4b1a-afa7-dcb8c9bd20b3/sheet_shots_1.jpg |
| GTA VI | dense 0:02-0:42 | https://app.devin.ai/attachments/52795e09-314e-4cd6-8c13-bd54c8b2e343/dense_2_42.jpg |
| GTA VI | dense 1:10-1:30 | https://app.devin.ai/attachments/79875d8d-5175-466b-8285-f9aa810da097/dense_70_90.jpg |
| Minecraft | dense 0:00-1:00 | https://app.devin.ai/attachments/5d8a3581-e8da-4d15-8648-ee9b1c92babe/dense_0_60.jpg |
| Parklife | shots | https://app.devin.ai/attachments/18c68034-9aad-4c56-ae03-2dd799061e50/sheet_shots_1.jpg |
| Parklife | dense 0:00-0:50 | https://app.devin.ai/attachments/4db1dc20-eb1f-4bb6-bc99-98d39cd6ce2a/dense_0_50.jpg |
| Forza Horizon 5 | shots | https://app.devin.ai/attachments/a4bb9e9b-75d4-4a19-83f6-4167f6af6b2e/sheet_shots_1.jpg |
| Forza Horizon 5 | dense 0:00-0:40 | https://app.devin.ai/attachments/0b14ff5f-5aae-489c-a69d-1f03f4c6678f/dense_0_40.jpg |
| Forza Horizon 5 | dense 1:24-1:56 | https://app.devin.ai/attachments/ecbc918c-3b52-4f1c-a2e7-26e490863c0f/dense_84_116.jpg |
| Evil Genius 2 | shots, first sheet | https://app.devin.ai/attachments/4078547f-5fb3-4320-a745-252a0ab49ee4/sheet_shots_1.jpg |
| Evil Genius 2 | dense 0:00-1:22 | https://app.devin.ai/attachments/f9158155-0a43-4b87-95f8-14741a12a6b3/dense_0_82.jpg |
| Evil Genius 2 | dense 0:24-0:48 | https://app.devin.ai/attachments/aeb21865-5dae-4bed-aa86-ce28b3659f7c/dense_24_48.jpg |
| Zelda TOTK 3 | dense 0:00-1:10 | https://app.devin.ai/attachments/980e9aa8-0596-417b-b557-d0bed549acfa/dense_0_70.jpg |
| Zelda TOTK 3 | dense 1:36-2:56 | https://app.devin.ai/attachments/4a2e19c8-cf2a-44f8-bc16-ce05f5d0684c/dense_96_176.jpg |
| Zelda TOTK 3 | dense 2:56-3:52 | https://app.devin.ai/attachments/162c358d-c32e-4be4-99ea-b0e2b4b18fbd/dense_176_232.jpg |
| Super Mario Odyssey | dense 0:00-1:20 | https://app.devin.ai/attachments/7cbfe190-f84c-4d01-a1c8-6e57ef8b5b60/dense_0_80.jpg |
| Flight Simulator | shots | https://app.devin.ai/attachments/51fbec5d-9163-4dfc-9862-edb2c8fc5d67/sheet_shots_1.jpg |
| Flight Simulator | dense 0:00-1:45 | https://app.devin.ai/attachments/f077222b-03e2-453f-9155-7d2db8e01ec5/dense_0_105.jpg |
| Minecraft Legends | shots | https://app.devin.ai/attachments/6023a8e7-294e-4013-b5a7-76e08fc49379/sheet_shots_1.jpg |
| Minecraft Legends | dense 0:00-2:12 | https://app.devin.ai/attachments/5154b5db-520a-4619-9a26-276dea86b126/dense_0_132.jpg |
| Minecraft Legends | dense 0:14-0:32 | https://app.devin.ai/attachments/24e26a3a-f36a-4f86-9371-97dd90b89cc3/dense_14_32.jpg |
| Minecraft Legends | dense 1:26-1:38 | https://app.devin.ai/attachments/7d57c85b-1ab1-4bfc-ba76-72a16376bd8c/dense_86_98.jpg |
| Ratchet & Clank | dense 0:00-2:20 | https://app.devin.ai/attachments/5d7b880d-adaa-4630-8ebc-f1fb2d885445/dense_0_140.jpg |
| Ratchet & Clank | dense 0:56-1:36 | https://app.devin.ai/attachments/e95898ff-1285-48df-9d5b-cb839ce5ea11/dense_56_96.jpg |

Generated but not uploaded: Evil Genius 2 shot sheets 2 and 3 and dense 3:20-4:17, Forza shot sheet 2, the Goodtimes reel shot sheet, and the shot sheets for Minecraft, Zelda and Mario (the dense sheets cover the same material).

## 17. Not done, and why

- The Evil Genius 2 previs comparison video (youtube `jpwSjjMs7t8`) was queued but its capture failed and I did not retry. Previs findings come from the article text only.
- The Goodtimes page embed turned out to be a mixed studio reel, so Parklife findings use the official release trailer plus the page text.
- No audio was listened to. Music statements come from loudness and tempo analysis. A human pass with ears should confirm phrase boundaries before the edit is locked to any of these timings.
- Fortnite, Satisfactory, No Man's Sky, Breath of the Wild, Planet Coaster, LEGO Worlds, Titanfall 2 and Apex were not inspected.
- Ratchet & Clank was inspected at lower depth than the other nine (two sheets, no usable shot detection).
- None of the build ideas were prototyped in the world. Feasibility notes are from reading the listed source files, not from running captures.
- No paid tools, logins or downloads of the source videos were used.
