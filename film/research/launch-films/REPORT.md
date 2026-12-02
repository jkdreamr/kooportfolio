# Launch films: what they do with the camera and the cut, and 15 shots to build from it

Brief: the owner's notes on the premiere cut were "we are not being creative at all" and "camera movements are not clean at all, why does it go side to side so much". This report studies 17 recent launch films that are not game trailers, measures their cuts and camera motion, and rewrites the best devices as shots for the Koo world.

No third-party frame, clip or audio is in this repository. Captures, contact sheets and frame strips stay outside the repo and were sent to the owner privately.

## Method

- Capture: official YouTube upload played in Chrome at 720p, screen recorded with FFmpeg `x11grab` at 30 fps, player `currentTime` logged every 100 ms and fitted against wall clock (residual 3 to 10 ms), then resampled to a source-time file. Audio taken from the page's media element. Method follows `film/research/refs-game-trailers/REPORT.md`.
- Cuts: FFmpeg scene detection on the source-time file. Timecodes below are source seconds; frame counts are capture frames at 30 fps (one capture frame = 2 Koo frames at 60 fps).
- Camera: `film/qa/sway.py` `measure()` per detected shot of 0.5 s or longer: peak pan in percent of frame width per second (%w/s) and direction reversals.
- Music: tempo from onset autocorrelation of the captured audio; then the share of cuts within 50 ms of a beat, against the share expected by chance for that tempo.
- Koo timing used for the rewrites: 129 BPM, 1 beat = 27.9 frames at 60 fps, 1 bar = 111.6 frames (`film/timeline.mjs`). Camera rig: `film/harness/steady.mjs` (`steady()`, lint limits yaw 40 deg/s, 0 reversals, 0 roll).

### Limits, stated plainly

- Time resolution is one capture frame (33 ms). Frame counts are ±1 capture frame. "Easing" is read from per-frame displacement at 192 px width or from frame strips; it is a description of the curve's shape, not a recovered bezier.
- Scene detection over-cuts on fast pans and continuous canvases (Grok Imagine, Sora 2 skater) and under-cuts on white-limbo films with invisible joins (iPhone Duo). Shot counts for those three are not true shot counts.
- `sway.py` measures image shift, so a subject thrown across a locked frame reads as pan (OP-XY head close-ups), and UI zooms read as pan (Cursor, Comet, Linear).
- Beat lock could only be shown where tempo strength was high. For most films the on-beat share equals chance: at this resolution I cannot show that they are cut to the beat, and several are plainly cut to action or dialogue.
- Cursor 2.0 and Linear Agent captures dropped 40% and 34% of video frames (60 fps sources). Their per-frame curves are not trustworthy; only per-second motion is reported.
- Nothing Phone (3a) took six attempts to capture (the player reset at about 40 s on five of them); only the sixth, complete run is used. Not found or not attempted: an official Grok companions (Ani) launch film on YouTube, an OpenAI device film, a Vercel/Next.js Conf opener, a Spotify Wrapped film, Arc (Dia was used instead). X-only uploads were not captured.
- There is no render of the Koo film on the research machine, so the Koo cut itself was not measured with `sway.py`; the comparison below is against the `steady.mjs` limits, not against footage.
- View counts and "widely praised" were not verified beyond the uploads being the official channels' launch films.
- Per-film shot tables are selective (the shots that carry the devices), not full shot lists.

## The numbers

| Film (official channel) | Length | Detected shots | Median shot | Tempo est. (strength) | Cuts on beat / chance | Median pan %w/s | 90th pct pan | Shots with 0 reversals |
|---|---|---|---|---|---|---|---|---|
| Introducing Grok Bot (Grok) | 106.0 s | 88 | 1.07 s | 124 (0.17) | 16% / 21% | 9 | 33 | 63 of 75 |
| Introducing Grok 4.5 (Grok) | 55.9 s | 8 | 1.85 s | 133 (0.54) | 43% / 22% (7 cuts) | 3 | 225 | 5 of 8 |
| Introducing Grok Imagine 1.5 Video (Grok) | 36.1 s | 24 (over-cut) | 0.27 s | 110 (0.69) | 22% / 18% | 25 | 48 | 9 of 10 |
| Introducing Cursor 2.0 (as uploaded on "Grok Build") | 64.4 s | 7 | 2.10 s | 113 (0.75) | 17% / 19% | 50 | 260 | 4 of 7 |
| Dia: Never Explain Yourself Again (The Browser Company) | 77.8 s | 89 | 0.60 s | 167 (0.23) | 30% / 28% | 6 | 25 | 50 of 53 |
| Introducing Comet (Perplexity) | 72.3 s | 18 | 2.42 s | 129 (0.14) | 24% / 22% | 84 | 541 | 4 of 11 |
| New MacBook Pro with PROLED XDR Display (Apple) | 116.7 s | 282 | 0.17 s | 140 (0.23) | 22% / 23% | 13 | 84 | 41 of 49 |
| Introducing the new iPhone Duo (Apple) | 186.6 s | 35 (under-cut) | 3.00 s | 124 (0.23) | 24% / 21% | 0 | 154 | 29 of 32 |
| OP-XY (teenage engineering) | 56.0 s | 27 | 1.00 s | 135 (0.58) | 42% / 23% | 13 | 114 | 11 of 19 |
| Say hello to R2 (Rivian) | 88.2 s | 174 | 0.27 s | 146 (0.34) | 25% / 24% | 16 | 74 | 59 of 63 |
| This is Sora 2 (OpenAI) | 57.3 s | 54 (over-cut) | 0.20 s | 136 (0.14) | 21% / 23% | 13 | 35 | 15 of 19 |
| All the launches at Config 2025 (Figma) | 81.1 s | 158 | 0.17 s | 130 (0.77) | 25% / 22% | 6 | 47 | 57 of 61 |
| Stripe Sessions 2024 (Stripe) | 108.9 s | 119 | 0.73 s | 166 (0.15) | 30% / 28% | 0 | 13 | 74 of 80 |
| The Human Experience (humane) | 60.0 s | 105 | 0.17 s | 198 (0.19) | 38% / 33% | 14 | 60 | 17 of 28 |
| Introducing Linear Agent (Linear) | 54.9 s | 3 | 9.70 s | 144 (0.11) | n/a (2 cuts) | 47 | 187 | 2 of 3 |
| Phone (3): Come to Play (Nothing) | 29.9 s | 32 | 0.43 s | 105 (0.09) | 26% / 18% | 0 | 0 | 16 of 16 |
| Phone (3a) Series: Power in Perspective (Nothing) | 112.8 s | 38 | 2.03 s | 120 (0.54) | 16% / 20% (54% / 40% on the half beat) | 0 | 52 | 31 of 33 |

What the numbers say about our two complaints:

1. **Side to side.** In the twelve films shot with a camera or a rendered product camera, between 79% and 100% of measured shots have zero direction reversals, and the median pan is 0 to 16 %w/s. The frame is either still, or travelling one way. The films with high pan and reversals are exactly the UI screen-recording films (Cursor 260 %w/s at the 90th percentile, Comet 541, Linear 187), which is the look we are trying to leave.
2. **Not creative.** The energy in the strong films does not come from the camera turning. It comes from three things: time skips along one path (stepped moves), registration (one thing held still on screen while everything else changes), and physical cover (a body, a screen, a shape crossing the lens). Apple and Rivian both use a regular burst grid of 5 capture frames (0.167 s; 103 of 280 intervals in the MacBook film, 41 of 173 in R2) separated by holds of 1.2 to 3.5 s.
3. **Beat lock.** Only OP-XY (42% on beat against 23% chance) and Grok 4.5 (7 cuts) are measurably on the beat. Figma's tempo is 130.0 BPM, the same as ours within 1 BPM, with a modal cut interval of a quarter beat (87 of 157 intervals), but its beat-lock share is 25% against 22% chance at my resolution.

## Per film

### 1. Introducing Grok Bot — Grok — youtube.com/watch?v=F1_0Lkp16Rc

Live action in an office, shallow focus, dialogue led. 63 of 75 shots have no reversal; median pan 9 %w/s.

| Source time | Length | What |
|---|---|---|
| 0.00–6.37 | 5 shots: 2.50, 1.37, 0.90, 0.83, 0.77 s | One centred line of type held while five rooms cut under it |
| 6.37–8.00 | 1.63 s | Macro of a dock, shallow focus |
| 8.00–9.47 | 7 steps: 4, 6, 9, 5, 4, 6, 10 f | One lateral move through the office cut into jumps |
| 16.23–20.37 | 0.73, 0.77, 0.63, 2.00 s | "Meet Yodo / Meet … / Meet Grok Bot" in one screen position over four pictures |
| 98.57–99.43 | 4 steps: 12, 5, 5, 4 f | A second stepped burst (detected only; frames not inspected) |

Devices:

- **Text carry, accelerating (0.00–6.37).** The line "We recently hired a new teammate" sits at frame centre and never moves. The picture under it changes five times, each shot shorter than the last (75, 41, 27, 25, 23 frames). On cuts 3 to 5 one word is replaced by a rising number (983, 2,744, 4,594). No easing anywhere: the type is the constant and the cut is uncovered.
- **Stepped lateral (8.00–9.47).** A single sideways move past desks is shown as seven fragments of 4 to 10 frames. Each fragment continues in the same direction; a dark foreground upright on the left grows from step to step. Nothing covers the jumps; same direction and same subject make them read as one move at higher speed.

### 2. Introducing Grok Imagine 1.5 Video — Grok — youtube.com/watch?v=SIfDV2JjLL4

One continuous black canvas of picture tiles. The virtual camera makes four moves in 36 s and each move goes one way only (vertical shift 0 through the first move, horizontal shift one sign).

| Source time | Length | What |
|---|---|---|
| 0.00–4.87 | 4.87 s | Full-frame live clip |
| 4.87–5.40 | 16 f | The clip shrinks to become one tile of a 3×2 grid |
| 7.50–9.07 | 48 f | Canvas slides left; next tile group arrives from the right |
| 8.97–11.57 | 2.60 s | Hold |
| 16.60–17.87 | 39 f | Diagonal move down-left onto the skater tile |
| 27.10–36.03 | 8.93 s | Logo |

Devices:

- **Shrink to tile (4.87–5.40, 16 frames).** The full-frame picture scales down to roughly a third of frame width and lands as the top-left tile; its five neighbours are already there, blurred, and sharpen over the same 16 frames. The focus pull hides the arrival. The caption appears under the grid on landing.
- **One-way canvas slide with ease-in (7.50–9.07).** Per-frame shift at 192 px width reads 1,1,1,1 … 2,2,2 … 3,3,3: it accelerates for the whole move and only settles in the last 6 frames. Captions are attached to tiles and travel with them. 0 reversals.

### 3. Introducing Grok 4.5 — Grok — youtube.com/watch?v=pS6_5PNS8qs

| Source time | Length | What |
|---|---|---|
| 0.00–21.53 | 21.53 s | Bar-chart motion graphics on white |
| 21.53–29.97 | 1.83, 1.87, 1.57, 1.43, 1.73 s | Five centred demo cards with a prompt bar, hard cuts |
| 29.97–35.97 | 6.00 s | Car airflow demo |

Devices: one worth keeping. **Even hard-cut card row (21.53–29.97):** five same-size, same-position cards at about 4 beats each (133 BPM), 43% of cuts on the beat against 22% chance. Everything else is interface and is rejected.

### 4. New MacBook Pro with PROLED XDR Display — Apple — youtube.com/watch?v=hnZI5uUSdEo

The strongest film in the set for us. 282 detected shots; bursts of 5-frame cuts at 14.03–15.83, 17.83–19.50, 22.83–25.80, 27.60–29.90, 40.20–41.97, 49.97–54.77, 59.83–62.03 and 99.27–101.70, separated by holds of 1.4 to 3.5 s. Every shot over 1.2 s after the opening has 0 reversals and pan at or under 25 %w/s.

| Source time | Length | What |
|---|---|---|
| 0.00–13.53 | 13.53 s | Dark room, logo |
| 13.53–15.83 | 10 steps of about 5 f | Stepped move into a laptop screen, whip right out |
| 17.20–19.50 | 69 f | Caption loses a word per step while the camera steps into the screen; whip left out |
| 22.87–25.87 | 5 stations: 28, 18, 16, 14, 8 f | Relay push down a row of desks |
| 48.27–49.97 | 51 f | Locked top-down of a spiral stair |
| 49.97–54.77 | 32 cuts of about 5 f | Run down the stair; laptop registered at frame centre |
| 63.30–64.30 | 30 f | Caption in depth, removed by a walker crossing the lens |
| 69.53–70.80 | 7 cuts, 4–9 f | "3 pounds light" pinned at centre over changing carriers |
| 71.37–71.97 | 4 steps: 3, 6, 6, 3 f | Day to night on one locked frame |

Devices:

- **Relay push (22.87–25.87).** The camera travels forward down one row of desks beside a window wall. At each desk it accelerates toward the laptop until the screen fills about 60% of frame width with motion blur, then jumps to the next desk, which is already further down the same room: same heading, same horizon, window wall still on the right. Station lengths shorten: 28, 18, 16, 14, 8 frames. Cover: the screen filling the frame plus blur. No lateral movement at any point.
- **Top-down, then object lock (48.27–54.77).** 51 frames looking straight down a spiral stair with people on it: the one moment of rest and a full geometry reset. Then 32 cuts of about 5 frames following different people down the stair. From 51.40 the laptop screen is held at the same screen position and about 35% of frame width in every cut, showing the same chip logo, while the carrier, clothes and background change and smear. The eye rests on the registered rectangle, so the chaos reads as clean.
- **Caption in depth with body wipe (63.30–64.30).** "Up to 16TB SSD" stands in the scene behind a foreground walker; his jacket hides part of the letters. Over 14 frames the line scales up about 1.5×. Words then drop from the left: "16TB SSD" for 4 frames, "SSD" for 3. At 64.03 the walker's jacket crosses the lens left to right in 9 frames and leaves a clean plate. The same word-drop runs at 17.20–18.27 ("Up to 2000 nits peak brightness" → "2000 nits peak brightness" → "peak brightness" → "brightness", 4 frames each) while the camera steps into the screen (15% of frame width to full frame in 51 frames) and exits by whip left with blur over 11 frames (19.13–19.50).

### 5. Say hello to R2 — Rivian — youtube.com/watch?v=1YV3fZaOQWA

174 detected shots, 59 of 63 measured shots with 0 reversals, pans 0 to 37 %w/s on shots over 1 s.

| Source time | Length | What |
|---|---|---|
| 0.00–1.70 | 10 steps: 2, 4, 7, 10, 5, 5, 5, 3, 6, 4 f | Tilt down from redwood canopy to the car, stepped |
| 1.70–10.27 | 1.20 s, 7.37 s | Two holds on the car (the longest shot of the film) |
| 10.27–12.57 | 8 shots: 5, 7, 7, 8, 18, 10, 5, 9 f | Texture flashes: surf from above, frond, slats, wave, rocks, road |
| 30.80–31.73 | 6 steps: 6, 4, 5, 4, 5, 4 f | Camera fixed to the front bumper |
| 31.73–33.13 | 9, 7, 3 f then 23 f | Tracking steps, then the car body crosses the lens |
| 40.70–41.87 | 35 f in 7 steps | Arc from front to three-quarter view in a red car park |
| 41.90–42.87 | 29 f | Top-down of the car driving the ramp |
| 42.90–43.93 | 6 steps: 7, 6, 4, 4, 4, 4 f | Aerial descent toward the car on a dirt road |

Devices:

- **Stepped tilt as an opening (0.00–1.70).** One tilt, one direction, ten fragments. It delivers the scale of a slow reveal in 51 frames, then pays it off with 8.6 s of near stillness. A slow move is replaced by skipped time, not by a faster camera.
- **Arc, then top-down, then descent (40.70–43.93).** One arc around the car, car held centred and growing about 1.3×, in seven fragments. Hard cut to straight overhead for 29 frames, where the camera is locked and only the car moves. Hard cut to a stepped aerial descent. Three views of one subject in 3.2 s, and none of them contains a reversal.
- **Hard mount (30.80–31.73).** The camera is bolted to the bumper: the grille stays fixed in the lower centre, the road streams under it. Six fragments with small reframes. Three shots (12.27–12.57, 15.83–16.00, 35.87–36.37) carry a red light leak on the right edge going into the cut.

### 6. OP-XY — teenage engineering — youtube.com/watch?v=ukES66CtiAg

135.1 BPM (strength 0.58), 42% of cuts on the beat against 23% chance: the only clearly beat-cut film.

| Source time | Length | What |
|---|---|---|
| 0.00–29.27 | 4.33, 5.40, 3.57, 5.33, 3.57, 5.33, 1.73 s | Three locked setups in rotation: about 10, 12, 8, 12, 8, 12, 4 beats |
| 29.27–36.30 | 15 cuts, 0.10–1.00 s | Dancer's head thrown across a black frame |
| 36.30–46.97 | 10.67 s (24 beats) | One lateral track right past both dancers to the rack wall, 109 %w/s, 0 reversals |
| 46.97–54.20 | 2.30, 2.17, 2.77 s | Three locked product macros |

Devices:

- **Movement budget.** In any shot either the camera moves or the subject moves, never both. The wides have pan 0; all the violence is the dancer's.
- **Bar ladder (0.00–29.27).** Shot lengths are whole multiples of 4 beats in the pattern 12, 8, 12, 8, 12, 4. The final 4-beat shot is what makes the cut into the frenzy land.
- **One long one-way track as payoff (36.30–46.97).** After 15 jump cuts, a single 24-beat track at constant speed with no reversal.

### 7. Introducing Comet — Perplexity — youtube.com/watch?v=YeldJ4UezDQ

The middle (16–61 s) is browser UI with zoom-pans up to 541 %w/s and is rejected.

| Source time | Length | What |
|---|---|---|
| 0.00–8.23 | 3.23 s, 5.00 s | Logo, "Connecting" on paper white |
| 8.23–8.60 | 11 f | White dot on black |
| 8.60–16.07 | 7.47 s | Orange sphere, serif words scrolling beside it |
| 61.23–62.77 | 46 f | "Ask anything, anywhere." on paper white |
| 62.77–63.37 | 18 f | Page greys, black dome rises, becomes space |

Devices:

- **Dome wipe (62.77–63.37, 18 frames, no cut).** The white page greys over 6 frames. The words blur, drift up and drop out left to right ("Ask" at 62.93, "anything," at 62.97, "anywhere." at 63.07). A black convex dome rises from the bottom edge between 63.10 and 63.33: fast for the first 4 frames, then it flattens as it fills the frame. Stars and the logo fade up from 63.60. The shape is the cut.
- **Circle match (8.23–8.60).** A white dot on black for 11 frames, then a hard cut to a sphere with the same centre on paper white.

### 8. All the launches at Config 2025 — Figma — youtube.com/watch?v=NHodnYFUT_I

130.0 BPM, strength 0.77. The frame is locked in 57 of 61 measured shots; content snaps inside it in steps of 3 to 8 frames with no easing. The look is interface and is rejected; one device survives.

| Source time | Length | What |
|---|---|---|
| 0.00–2.57 | 48 f, then 5, 4, 20, 16 f | Label, then cut-paper shapes re-stack in four hard steps |
| 7.53–8.93 | steps of 3–8 f | One frame becomes two, then three, widths |
| 17.70–19.80 | 0.60, 0.40, 0.50, 0.60 s | Four flat colour fields with the same outline grid |
| 19.80– | 0.47 s … | The grid fills with pictures |

Device: **colour-slab count-in (17.70–19.80).** Four full-frame flat colours (grey-mauve, green, purple, yellow), about one beat each at 130 BPM, hard cuts, each carrying the same empty 4×2 outline. The fifth beat fills the grid. A four-count made of nothing but colour, which makes the next image feel like a downbeat.

### 9. Phone (3): Come to Play — Nothing — youtube.com/watch?v=MHGQRnvE9GQ

Every measured shot has pan 0 and 0 reversals.

| Source time | Length | What |
|---|---|---|
| 0.00–3.57 | 3.57 s | Overhead of a hand placing the phone on a table |
| 6.03–7.07 | 6 steps, 4–8 f | Macro of the phone back: pixel bottle turns one step per cut |
| 7.07–11.13 | 1.57, 1.23, 1.27 s | Three faces |
| 12.10–15.47 | 0.63, 0.63, 0.67, 0.60, 0.83 s | Faces at half length |
| 15.47–17.67 | 6, 4, 8, 6, 5, 5 f, then 32 f | Bottle steps, lands |
| 21.33–24.87 | 3.53 s | High wide of the whole table |

Device: **an object in the scene is the metronome.** The spinning bottle is shown from one locked macro position and advances one step per cut; reaction shots between its appearances halve (about 1.3 s, then about 0.63 s). The cut rate is motivated by something visible in the world.

### 10. Dia: Never Explain Yourself Again — The Browser Company — youtube.com/watch?v=YVOw0TAO9ok

Live-action kitchen comedy. 50 of 53 shots with 0 reversals.

| Source time | Length | What |
|---|---|---|
| 0.00–0.83 | 6 steps: 2, 3, 5, 5, 5, 5 f | Tablecloth thrown toward the lens and settling |
| 10.17–12.00 | 10 steps, 4–6 f | One pan right to left across the kitchen; people jump to new places each step |

Devices: **open mid-action on a cover** (the first frame is already cloth in motion; there is no establishing frame), and **time-skip pan** (one direction, ten fragments, the room's occupants rearranged between fragments).

### 11. The Human Experience — humane — youtube.com/watch?v=XdAlAI9TLww

Handheld live action; 11 of 28 shots contain reversals, so the camera itself is not a model. One editing device:

| Source time | Length | What |
|---|---|---|
| 2.13–3.33 | 5 steps | Pan across a bus window, stepped |
| 5.27–6.23 | 5 steps, 5–7 f | Hand on fruit, focus stepping back |
| 17.23–18.53 | 7 cuts, 3–15 f | A toddler's steps, one cut per footfall |
| 24.83–25.60 | 6 steps, about 5 f | Dancer at a crossing, locked frame, crowd pops |

Device: **cut on the footfall (17.23–18.53).** Low locked frame at floor height; each cut removes the time between two steps, so the film's rhythm is the subject's own.

### 12. Introducing Linear Agent — Linear — youtube.com/watch?v=mRql2VJ99gM

Interface on a tilted dark plane; rejected as a look. Per-second motion shows the rule worth taking: the camera is at 0 for 6 to 8 s, then makes one move confined to about 1 s (at 3, 11, 17, 29 and 35 s), and the horizontal component has the same sign every time until 40 s. Five moves in 40 s. **It never drifts.**

### 13. Films studied and set aside

| Film | Why it is not a model for us |
|---|---|
| Introducing Cursor 2.0 — youtube.com/watch?v=An8IM-kPyms | One 42.6 s screen recording with zoom-pans: 406 %w/s peak, 13 reversals. This is the side-to-side problem in its pure form. |
| Introducing the new iPhone Duo — youtube.com/watch?v=FUfGcZ092b0 | Object on white with holds of 5 to 15 s and slow turns. Only the fold is useful: at 169.00–173.40 every cut lands on the device closing (the object's own motion covers the cut). |
| This is Sora 2 — youtube.com/watch?v=lEcg6AJ6DVY | Generated clips with side-on subject tracking; no designed transitions; opens on a 2.9 s black title. |
| Phone (3a) Series: Power in Perspective — youtube.com/watch?v=YxlN6WI97z0 | Locked product renders on a white and black diptych, 31 of 33 shots with pan 0. Useful only for its cadence: shots 2 to 7 last 1.93 to 2.07 s, which is 4 beats each at 120 BPM. |
| Stripe Sessions 2024 — youtube.com/watch?v=KH0_HM6e66w | An event recap, not an opener. Median pan 0. One usable idea at 10.97–13.43: a low locked frame in a lobby, time-skipped, with walkers crossing close to the lens. |

## The 15 most stealable devices, rewritten for the Koo world

Ranked by how much they answer the two complaints. Beats are at 129 BPM (1 beat = 27.9 frames at 60 fps; ½ beat = 14 frames; ¼ beat = 7 frames). "Engine" means a real camera path rendered through `film/harness`; "comp" means a film-layer pass under `film/comp/`. Every engine path is a `steady()` straight line or single arc with 0 reversals and 0 roll.

**1. Relay push through the four rooms** (from MacBook Pro 22.87–25.87)
- Where: `r1`–`r4` (16 beats): Cognition office, writing desk, Beat Lab, Go room.
- Shot: four straight forward lines, one per room, each aimed at one object: monitor, the page on the desk, the drum pads, the Go board. Each line accelerates (ease-in only) until the object fills 60% of frame width, and the cut happens on that frame. The next room starts already moving at the previous exit speed, with the horizon at the same height.
- Length: 4, 4, 2, 2 beats, then the four rooms again at 1 beat each: 16 beats. This replaces the current one continuous flight through the rooms.
- Build: engine. Four `steady()` two-point paths, `ease` = quadratic in, `pitch` equal across all four. Cover is the object filling the frame; add 2 frames of directional blur in comp on each side of the cut. No yaw at all.

**2. Ball lock across the sports** (from MacBook Pro 49.97–54.77)
- Where: `s3`–`s9`: rowing, basketball, skate, badminton, golf, football.
- Shot: the moving object (oar blade, basketball, skateboard deck, shuttlecock, golf ball, football) is held at the same screen point, 40% from the left and 55% from the top, at the same apparent size (12% of frame width), for six consecutive shots. Everything else streams past.
- Length: use it as the last 5 beats of the sports run: 6 shots of ½ beat, then one 2-beat shot where the football leaves the registered point and the camera does not follow. It replaces the three whip wipes in `s4`–`s6`.
- Build: engine camera parented to each object with a fixed offset and fixed heading (no look-at swing: heading is the object's velocity at shot start). Then a comp stabilise that pins the object centroid to within 2 px. Cuts are uncovered; registration is the cover.

**3. Stepped descent onto Home** (from Rivian 0.00–1.70 and Grok Bot 8.00–9.47)
- Where: `h1`–`h2`, the Home island descent.
- Shot: keep the existing straight descent path but render it as 12 s of travel and show 8 fragments, each jumping 1.5 s forward along the same line. Then land on one 4-beat continuous run at street height.
- Length: 8 fragments of ½ beat (4 beats) plus 4 beats: 2 bars.
- Build: engine, one `steady()` path at constant speed; the stepping is done in `assemble.mjs` by frame ranges, not by moving the camera faster. Because every fragment is the same line, sway reversals stay 0 by construction.

**4. Sign in the street, wiped by a walker** (from MacBook Pro 63.30–64.30)
- Where: `j4`, the neon plaza, cutting into `j5`.
- Shot: a neon sign reading a three-word line stands across the street as world geometry, behind a pedestrian. Camera flies straight down the street. The sign loses its left word every ¼ beat (three words, two words, one word) as it grows, then the pedestrian crosses the lens left to right in 14 frames and the cut to the subway sits on the fully covered frame.
- Length: 3 beats.
- Build: engine: sign mesh with three separately switchable words, one walker on a scripted crossing 0.6 m from the lens. No film-layer text. This is world-surface text, which the treatment allows.

**5. Five worlds through the first rip** (from Grok Bot 0.00–6.37)
- Where: `o1`–`o2`, the white page with "Koo".
- Shot: the word and the page stay locked. The rip opens once, and through the hole the picture changes five times before we go through: Home street, Hoover Tower fall, train nose, jet wing, Korea rooftops. Each view is already flying forward. Then the camera goes through on the fifth.
- Length: 4, 2, 1, ½, ½ beats: 8 beats.
- Build: comp for the page and rip matte; engine for the five plates, all straight forward lines with the vanishing point placed at the centre of the hole. The page never scales, so there is no push-in.

**6. Plumb drop** (from MacBook Pro 48.27–49.97, Rivian 41.90–42.87, Nothing 21.33–24.87)
- Where: `s1`, over Hoover Tower (replacing the rolling fall); again over the Go board in `r4`.
- Shot: lens pointing straight down, camera falling on a vertical line at constant speed, no rotation. The subject moves through frame (rowing shell crossing, a stone being placed). It is the one geometry reset per act.
- Length: 2 beats (the references hold 29 to 51 frames, which is 2 to 3.7 beats for us; take the short end).
- Build: engine, two-point `steady()` path with x and z fixed, pitch −90 deg. It moves, so it does not break the no-locked-wide rule.

**7. Hard mount on the train, sleepers on the sixteenth** (from Rivian 30.80–31.73 and Nothing 6.03–17.67)
- Where: `h5`–`h6`, the train ride.
- Shot: camera bolted 0.4 m above the rail ahead of the train nose, heading locked to the track tangent. Set train speed so one sleeper passes the bottom edge every 7 frames (¼ beat). The nose stays fixed in the lower centre. Four reframes on the beat: nose, wheel, window line, roof, all facing the direction of travel.
- Length: 4 beats.
- Build: engine, camera parented to the train. Train speed = sleeper spacing × 60 / 7 units per second. The world is the metronome; nothing needs to be cut to make the beat visible.

**8. Wing dome** (from Comet 62.77–63.37)
- Where: `j1`, the jet.
- Shot: the curved underside of the wing rises from the bottom edge as a dark convex shape, fast for 5 frames then flattening, and fills the frame in 14 frames. The Korea rooftops shot begins under it.
- Length: ½ beat for the wipe inside a 2-beat shot.
- Build: engine if the wing can pass 0.3 m over a camera flying a straight line under it; otherwise comp with the wing silhouette rendered from the engine as a matte. Either way the camera path is straight.

**9. Arc, plumb, descent on N Seoul Tower** (from Rivian 40.70–43.93)
- Where: second half of `j6`, N Seoul Tower.
- Shot: three views of the tower with hard cuts. (a) one 60 deg arc at constant radius, tower centred, shown as 4 fragments; (b) plumb drop down the tower axis; (c) stepped straight descent toward the base in 4 fragments.
- Length: 1 + 1 + 2 beats.
- Build: engine. The arc is rendered at 30 deg/s over 2 s (inside the 40 deg/s lint limit) and stepped in the edit, so it reads fast without the camera turning fast.

**10. Whip or nothing** (from MacBook Pro 15.57–15.83 and 19.13–19.50, Linear)
- Where: the exits of `h4` (theater), `k2` (party) and `s4`–`s6` if device 2 is not used.
- Shot: yaw is 0 for the whole shot, then one whip of 90 deg in 7 frames (¼ beat) with blur, and the cut sits at the midpoint of the whip. The next shot begins with the second half of a whip in the same direction.
- Length: ¼ beat on the end of any shot.
- Build: engine plus comp blur. This needs a rule change in `steady.mjs` lint: yaw rate must be under 40 deg/s or over 600 deg/s, never between. The band in between is where "side to side" lives.

**11. Paper slab count-in** (from Figma 17.70–19.80)
- Where: the last bar of `j6`, before the run `x1`–`x4`.
- Shot: four full-frame sheets of flat paper in the three island colours plus white, one per beat, each ripped away on the beat to show the next. The fifth beat is the first frame of the run between worlds.
- Length: 4 beats.
- Build: comp, reusing the tear pass. No type, no outlines.

**12. The islands land inside the "o"** (from Grok Imagine 4.87–5.40 and Comet 8.23–8.60)
- Where: end of `r5` into `c1`.
- Shot: at the end of the pull-back, the frame holding the three islands shrinks in 14 frames to sit exactly inside the first "o" of "Koo" on the white page. Start soft and sharpen the page over the same 14 frames so the focus change hides the landing.
- Length: ½ beat for the move, then the page for the remaining bars.
- Build: comp. The engine shot under it is the existing straight pull-back; the scale-down is linear, with no ease-out tail.

**13. Day to night in four steps** (from MacBook Pro 71.37–71.97)
- Where: `s11`, the campus street run that already goes from sunset to night.
- Shot: one straight forward run down the street. The lighting jumps four times on consecutive ¼ beats: golden hour, dusk, blue hour, night with lamps on. The camera path is continuous.
- Length: 1 beat inside a 4-beat shot.
- Build: engine if time of day is a parameter (render four passes on the same path and cut between them at the same frame number); otherwise four comp grades. I did not check whether the engine exposes time of day.

**14. Bar ladder, then one long line** (from OP-XY 0.00–29.27 and 36.30–46.97)
- Where: `j2`–`j6`.
- Shot: lengths 8, 4, 8, 4, 2, 2 beats across water approach, eaves, plaza, platform and two stepped fragments, then pay off with one unbroken 8-beat straight flight down the Han at constant speed toward the tower.
- Length: 36 beats in total (the current `j2`–`j6` total is 40).
- Build: engine; the river flight is a single two-point `steady()` path. This is a rule for `timeline.mjs` more than a shot.

**15. Cut on the bounce** (from humane 17.23–18.53 and iPhone Duo 169.00–173.40)
- Where: `s4` and `s6`, basketball and badminton.
- Shot: low camera flying a straight line along the court at floor height. Each cut removes the flight of the ball, so the frame only ever shows a bounce or a racket hit, one per ½ beat.
- Length: 4 beats, 8 hits, split over the two shots.
- Build: engine: run the minigame at a tempo where bounces fall every 14 frames, or record a longer rally on one path and select the hits in `assemble.mjs`.

## Rejected

| Device | Seen in | Why |
|---|---|---|
| Zoom-pan across a screen | Cursor 2.0, Comet 16–61 s, Linear, Grok 4.5 | Interface, reverses direction, pans of 187 to 541 %w/s. |
| Slow turn of an object on white | iPhone Duo | Slow, and it is a push-in or orbit by another name. |
| Smooth stepped push into a screen as a standalone shot | MacBook Pro 13.53–15.83 | Usable only at relay speed (device 1); on its own it is a push-in. |
| Handheld following of a person | humane, Sora 2 | 11 of 28 humane shots reverse; this is the wobble we are removing. |
| Captions pinned over the picture | Grok Bot 16.23–20.37, MacBook Pro 69.53–70.80 | Overlay type. Only the in-world version (device 4) and the page version (device 5) are kept. |
| Head-throw close-ups | OP-XY 29.27–36.30 | Subject motion reads as camera shake at our scale. |
| Lateral track with the lens across the path | OP-XY 36.30–46.97 | Clean in the source (0 reversals), but a sideways view is the first thing the owner will read as side to side. Kept only as a forward flight (device 14). |
| Locked wides and recap coverage | Stripe Sessions | Postcards. |

## Conflicts with the current timeline

- `c2` is written as "push to the word Koo". Every page shot in the references that works is locked (Comet, Grok Bot). Device 12 ends on a locked page.
- `s1` is a rolling fall. Roll is outside the `steady.mjs` rule and none of the references roll; device 6 replaces it.
- `s4`–`s6` end on three whip wipes in a row. The references use a whip once per sequence at most; devices 2 and 15 replace two of them.
- `k2` "turning on the kick" is a mid-shot turn. Under device 10 it becomes a straight pass with one whip at the end.

## Rules to lift into `film/`

1. Per shot: 0 reversals, and yaw either under 40 deg/s or a whip over 600 deg/s lasting at most 7 frames.
2. Speed comes from skipped time on one path, not from a faster or turning camera. Fragment length ½ beat; flash bursts ¼ beat; never more than 8 fragments before a continuous shot of 4 beats or more.
3. Each burst needs one registered thing on screen: an object at a fixed point, the page, or the vanishing point.
4. One plumb drop per act as the reset.
5. Every cut inside a sequence is either uncovered with matched heading, or covered by something physical that takes 7 to 14 frames to cross: a body, a wing, a screen-filling object, a sheet of paper.
