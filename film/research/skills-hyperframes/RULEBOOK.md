# Koo film rulebook

A checklist for the crew. Each rule names the skill it comes from. Source keys:

| Key | Source |
|---|---|
| HF | heygen-com/hyperframes skills (`motion.md`, `story.md`, `sound.md`, `review.md`, `types/3d.md`, `types/music.md`) |
| NSM | ferndesk/no-slop-motion |
| MGM | Pedroshakoor/Motion-God-Mode |
| VD | rsmed31/video-director-skill |
| VSC | windyinwind/hyper-videocraft (`video-shotcraft`, `aesthetic-rules.md`) |
| MTS | VisualxIntelligence/motion-tools-and-skills `docs/techniques.md` |
| MMX | `motionmaxxing` inside motion-tools-and-skills |
| VFX | `threejs-aaa-vfx-builder` (majidmanzarpour/threejs-game-skills, vendored in motion-tools-and-skills) |
| EK | emilkowalski/skill (`review-animations`, `choreograph`) |
| HUM | blader/humanizer |
| TS | Leonxlnx/taste-skill |
| VWG | Vercel Web Interface Guidelines |

## 1. Shot design

- [ ] Frame 0 is a poster: a readable image of the world, never black, never a logo alone. (HF story, MGM)
- [ ] The first 2 s are the densest of the film, and the hook works with the sound off. (HF story, NSM)
- [ ] One shot, one idea. Pause any frame: the focus is obvious within 1 s. (NSM)
- [ ] One hero per frame, three subjects at most. (MMX)
- [ ] One carrier the eye follows across the whole film (for us: the player character or the train), and one home stage the film returns to. (HF story, MGM)
- [ ] The opening hero action gets a complete arc of at least 3 s. The first cut of any opening is too fast. (VSC R3, Q5)
- [ ] Every shot's plan row names how it leaves (an "Out" column). (MTS)
- [ ] Each camera or animation technique is the star once per film. (VSC)
- [ ] No small object on a dark void, no decorative particles, glow or debris. (HF story, MGM)
- [ ] No object pinned at the same screen coordinates for 3 or more shots. (MMX)
- [ ] The payoff lands once, at 60 to 80 percent of the runtime. The mark lands in the last 5 to 10 percent. (HF story)
- [ ] The ending is the film's energy peak and gathers one element from every place shown around the wordmark. The first ending draft is too timid. (VSC Q8)
- [ ] The ending rhymes with the opening. (HF music, VD)
- [ ] Write an inventory of 8 to 12 things only this world has, and build every shot from that list. (VD)

## 2. Camera motion

- [ ] Every camera move has a cause on screen: following, revealing, arriving. (MGM)
- [ ] Fly through or into a subject instead of orbiting it. Slow orbits stay at 3 to 5 degrees per second. (HF 3d, HF motion)
- [ ] No handheld shake. (VSC Q3)
- [ ] The camera stays on ones (every frame) even if characters animate on twos. (MTS)
- [ ] Never the same move twice in a row. About one new move per 10 s. (VD)
- [ ] Close-ups of an object: side tilt, visible height, slight orbit, contrasting backdrop, then pull back to the main scene. (VSC Q7)
- [ ] Shots that carry world text (signs, the cinema marquee) are framed near level, not steeply tilted. (VSC Q6)
- [ ] Full-frame, camera-level beat hits: 3 at most in the film, at least 16 beats apart. Other beats move elements only. (VSC R4)
- [ ] A held frame keeps one living thing moving: cloud drift, water, light. (MMX)

## 3. Easing

- [ ] Arrivals decelerate: `expo.out` or `power4.out`, most of the travel in the first 4 to 8 frames, long tail, no bounce. (HF motion, MMX)
- [ ] Exits accelerate (`power3.in`) and are 40 to 50 percent shorter than entrances. (HF motion)
- [ ] Camera moves and on-screen repositioning use ease-in-out. (HF motion, EK)
- [ ] No linear motion except constant drift such as clouds. (NSM, EK)
- [ ] The same `power2.out` 0.5 s on everything reads as generated. Each role gets its own curve. (HF motion)
- [ ] Nothing scales from 0. Start at 0.9 to 0.97 with opacity, or land from oversize. (EK, MMX)
- [ ] One visible spring in the whole film at most, bounce 0.1 to 0.3. Overshoot is for characters, not type. (MMX, EK, NSM)
- [ ] Speed is acceleration, not constant velocity. Batched entrances get faster, then rest 0.5 s. (VSC R2)
- [ ] Animate transforms and opacity only. HyperFrames lint rejects layout tweens. (VWG, HF)
- [ ] Transform origin sits where the motion physically starts. (VWG)

## 4. Editing rhythm

- [ ] Cut on motion, at the fastest frame of the move, with matching direction and speed on both sides. Scenes start already moving. (MMX, HF motion)
- [ ] Transition preference: match cut, camera through an object, morph, a transition native to the world (train tunnel, cloud bank), soft fade last. (NSM)
- [ ] Three to five transition kinds in the film, each caused by something on screen. (HF motion)
- [ ] No black dips, white flashes, glitch, light leaks, iris or colour-flood wipes. (NSM, VD, MMX)
- [ ] Pacing needs contrast: after a burst, hold 0.4 to 0.8 s. Before the payoff, a designed breath of 0.6 to 1.5 s. (NSM, MMX, MGM)
- [ ] Two or three crescendos: stillness, then the hit on a music accent, one tuned sound, then at least 1 s of air. (NSM)
- [ ] Montage cuts 0.13 to 0.8 s, ordinary shots average 1.8 to 3 s. Cut density follows the music's energy. (HF motion, HF music)
- [ ] No treatment runs longer than 6 s unchanged, and not every beat gets a cut. (HF music)
- [ ] Check both sides of every cut on a 0.1 s strip. A match cut 20 px off is a jump. (NSM, VD)
- [ ] No run of more than 3 identical frames outside a planned hold. (MMX G2)
- [ ] Final shot is at most 25 percent of the film, and the end hold is 0.6 to 1.4 s. (MMX G3)

## 5. Typography

- [ ] The only authored text is "Koo" at the start and the end. Everything else is text that exists in the world. (film/README.md)
- [ ] The landed title is dead still. No creeping scale, no slide after landing. (HF motion)
- [ ] "Koo" holds a full 1 s at the open and at the end. (VSC R1)
- [ ] Per-letter entrance 0.1 s apart, opacity and a slight blur to sharp, y offset, `expo.out` or `power3.out`. (HF motion, NSM)
- [ ] Letter delays are not uniform. The lead letter moves first, travels most and settles last. (EK choreograph)
- [ ] One entrance per container: do not animate the word and stagger its letters as two separate moves. (EK choreograph)
- [ ] Lockup width is 15 to 30 percent of the frame for the end mark. A hero word may fill 60 to 90 percent. (HF story, HF motion)
- [ ] The title sits where the eye already is from the previous shot, over quiet sky. `check` flagged 1.39:1 contrast when our demo title crossed an island. (NSM, HF review)
- [ ] The mark is performed (built, revealed by the world), not faded in. No centred static card that fades in and out. (HF story, VD)
- [ ] No gradient text, glow outline, hard offset shadow or typed-with-caret reveal. (VD, NSM, MMX)
- [ ] Animate a wrapper, not the text node, and preload the font. (VWG)
- [ ] Text inside the 3D world is rasterised at 2 to 4 times its on-screen size. Depth of field does not fix a blurry texture. (VSC Q2)

## 6. Sound sync

- [ ] Lock the music grid before the storyboard. One cue file drives picture, score, SFX and the sync check. (MTS)
- [ ] Beat times come from analysis of the actual track, not a single BPM number. Frame of beat n is computed from the index, never by adding a rounded step. (VSC, HF motion)
- [ ] The payoff and the mark land on strong beats. Ordinary cuts follow motion, not drums. (HF sound)
- [ ] Hits align to cuts within 1 frame. The SFX peak lands 1 frame after the picture. (MGM, HF sound)
- [ ] Place SFX by their measured peak, not the start of the file. (MTS)
- [ ] Every SFX has a visible cause. No sound on every landing, no whoosh on every cut. (HF sound, NSM, VD)
- [ ] Riser into impact once per film. The riser ends exactly on the cut frame. (HF sound, VD)
- [ ] Silence is a cue: drop 0.35 s before the reveal. (MGM)
- [ ] Join music only on downbeats, cut whole bars, never time-stretch. End on a bar line. (NSM, HF sound)
- [ ] SFX are tuned to the track's key, sit 3 to 6 dB over the bed, and the music ducks 3 dB around them. (NSM, HF sound, MTS)
- [ ] Master at -14 LUFS, true peak at or below -1 dBTP, AAC 48 kHz 192 kbps, `+faststart`. (NSM, VD)
- [ ] After the render, re-extract the audio and verify cut-to-beat error is 3 frames or less. (VSC)

## 7. Anti-slop tells

### Visual

- [ ] Hard offset shadows, radial glows, vignettes. (NSM)
- [ ] Bloom doing the work. An effect must read with bloom off. (VFX)
- [ ] Spinning glowing rings and point bursts. (VFX)
- [ ] Particles, fake grain or glitch added for energy. Grain, if any, goes in at the ffmpeg stage. (MGM, MTS)
- [ ] Everything fades and slides up. Almost nothing should fade. (HF story, MMX)
- [ ] Every scene entering the same way, the same layout every section. (HF motion, VD)
- [ ] Breathing or floating loops on titles. (HF motion)
- [ ] Page chrome, HUD labels, counters, progress bars, corner brackets. Hide the game's DOM HUD for capture. (MMX)
- [ ] A dot that becomes the logo, the name's first association. (MMX)
- [ ] A web-footer ending or an end card held longer than 1.4 s. (MMX)
- [ ] A shot with no camera or subject motion is a slide. (NSM)
- [ ] A film nobody looked at. A render is not done until its frames were viewed. (MMX)

### Text (film copy, description, commit and report prose)

- [ ] "Not X but Y" constructions and staged run-ups before the point. (HUM 1, 4)
- [ ] One-line dramatic closers and sayings that sound deep. (HUM 2, 3)
- [ ] Forced triads and repeated sentence openings. (HUM 6, 7)
- [ ] Dashes as the universal connector. (HUM 8)
- [ ] Inflated significance and sales language. (HUM 13, 16)
- [ ] Captions or explanatory lines under an image. (TS house rule 1)
- [ ] URLs, calls to action, "coming soon". (film/README.md)

### Audio

- [ ] Whoosh on every cut. (VD)
- [ ] Synth chimes on every landing. (HF sound)
- [ ] The same SFX take repeated. Rotate 2 to 3 takes. (HF sound)
- [ ] Jumps of more than 6 dB that no picture event explains. (MTS)
- [ ] Music that fades out mid-bar. (HF sound)
- [ ] Audio whose licence cannot be traced. The hyper-videocraft pack says so about its own files. (VSC `ATTRIBUTION.md`)

## 8. Review gates

- [ ] `hyperframes lint` and `hyperframes check` pass on the overlay project. (HF)
- [ ] Muted pass, audio-only pass, half-speed pass. (MGM, NSM)
- [ ] Contact sheet every 0.2 s, every 0.1 s around cuts. (MGM)
- [ ] A separate reviewer who did not build the shot, judging only frames, with notes in the form `t=4.2s, where, problem, exact change, what stays`. (VD, HF review, MTS)
- [ ] Fix the single most damaging issue, re-render, repeat. Three rounds at most. (MGM, VD)
- [ ] Seek-order test: render the same frame after seeking forward and backward and compare hashes. (MTS)
- [ ] `ffmpeg` `blackdetect` and `ebur128` on the final file. (MTS)
- [ ] Three acceptance gates: storyboard with keyframes, the hardest 2 to 4 s finished, then the whole film. (MTS)
