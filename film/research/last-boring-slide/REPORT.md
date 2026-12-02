# The Last Boring Slide: engineering study and eight code-driven sequences for "Koo: The World Premiere"

Label: `last-boring-slide`. Branch: `film/r-last-boring-slide`. Reference: https://thelastboringslide.com/ (studied 2026-12-01).

## 0. What was actually inspected, and how

| What | How | Depth |
|---|---|---|
| Main talk at `/` (13 scenes, 43 beats, 12 transitions) | Loaded in the VM's Chrome through Playwright over CDP at 1280x720 with the site's own query flags `?headless&quick&px=1`. The page exposes `window.__deck` with a test API. I called `__deck.test.seek(sceneId, beat, seconds)` and `__deck.test.trans(sceneId, progress)` and took a screenshot after each call. | 448 stills: 8 per transition (p = 0.08 to 0.92) and a still roughly every 0.9 to 1 s of every beat, plus holds. All 13 scenes covered. |
| Frame analysis | Stills assembled into 13 contact sheets (Pillow) and read one frame at a time. FFmpeg `signalstats` run over each scene's still sequence for mean luma and saturation. | Sampled stills, not continuous video. I did not record or watch real-time playback, so sub-second motion (easing feel, motion blur in motion) is inferred from code plus the stills. |
| Source | `curl` of `/` (one 5.07 MB self-contained HTML). Two big inline scripts: fonts and assets as base64, then a 1.47 MB bundle (three.js, MIT header intact, plus about 720k characters of app code). Read the engine, type system, transitions, post chain, audio engine and the shader comments of every scene. | Read, not executed outside the page. The bundle is minified; names below such as `S3`, `W3`, `G3` are the minified identifiers. |
| Sound | Code only. The capture browser had no audio output and I did not listen to it. | Everything in section 5 is from reading the Web Audio code, not from hearing it. |
| `/transcript` | `curl`, text extracted. | Full read. |
| `/challenge` gallery | `curl`, text and links extracted. 15 third-party works listed under `/showcase/<slug>`. | Catalogue read in full. 8 showcase landing pages opened and screenshotted (poster, description, credits). See section 6 for which were launched. |
| Rendering conditions | Software WebGL2 (the VM has no GPU), adaptive resolution off via `quick`. | Colour, bloom and grain are as rendered by SwiftShader at 720p. Fine film grain and thin lines may differ on a GPU. |

Note on the site itself: every frame carries site chrome that is not part of the talk (a "Challenge Gallery" pill top right, a promotional banner bottom centre, an ad slot on the gallery). The talk is credited on the site to Nikita (@fluxxrider). The site's dates and claims are the talk's own fiction or forecast; none of it is used here as fact.

No third-party frames are committed. Contact sheets are attachments (section 9). The only images in this folder are stills of my own prototypes.

## 1. Architecture (what the page is)

1. **DOM**: one `<canvas id="stage">`, one `<div id="ui">` for the play/notes chrome. All film text is drawn in WebGL. There is no HTML text over the picture.
2. **Renderer**: three.js `WebGLRenderer` (antialias off, no stencil), WebGL2, GLSL ES 3.00. Every scene renders into its own float framebuffer; nothing draws straight to the screen.
3. **Logical stage**: a fixed 1920x1080 orthographic "view" for type and 2D overlays, independent of device pixels. Scenes are free to add their own perspective cameras or pure fragment-shader raymarchers underneath.
4. **Deck model**: `scenes[] = { id, title, enterWith, hud, beats: [{dur, hold, delay, page}], create(ctx) }`. `create` returns `{ init, enter, update(s), render(target, s), portal?, pointer? }`.
5. **The timing primitive**: a state object `s` with `s.p[b]` (0..1 progress of beat b), `s.at(b)` (seconds into beat b) and `s.k(b, t0, t1, ease)` (an eased 0..1 window inside a beat). Every animated value in every scene is an expression of these. Nothing integrates over frames, which is why `test.seek` can jump anywhere and the frame is identical.
6. **Scrubbing rules**: beats advance at `dt/dur`; when you skip ahead, earlier beats catch up at 3x; going back rewinds at 2.4x. So a live presenter can interrupt and the picture stays coherent.
7. **Post chain** (one shared pass per frame): threshold bloom on a 6-level downsample pyramid, AgX tonemap by default (ACES optional), contrast, saturation, lift and gain, vignette, grain, radial chromatic aberration, halation (bloom re-added with a warm tint). Each scene sets its own values, so the grade is per scene.
8. **Budget control**: resolution ladder `[1, 0.84, 0.7, 0.58]` chosen from frame time; scenes more than one step away are "parked" (their framebuffers shrunk to 2x2); the next two scenes are pre-warmed by rendering every beat once at p = 0.5 so shader compilation never lands on a cut.
9. **Type**: fonts bundled in the HTML (Unbounded 300/800, Anton, JetBrains Mono 700, a pixel face, Newsreader, Geist, Geist Mono). See section 3.

**Buildable for Koo**: adopt the same contract for the film runner. One `frame(t)` per shot, a `k(t, t0, t1, ease)` helper, shots render to a target, one shared grade pass, and a `window.__film.seek(t)` hook so Playwright can render the film frame by frame at a fixed 60 fps with no dropped frames. Both prototypes in this folder already expose that hook.

## 2. Sequence by sequence

Offsets are autoplay offsets computed from the beat metadata (delay + dur + hold per beat), so they are approximate; the talk is presenter-paced. Total is about 477 s. "T" is the transition into the scene. Mean luma (Y, 0..255) and saturation come from FFmpeg `signalstats` over that scene's beat stills (site banner included, so read them as relative).

### 2.1 `office` "The Future of AI" (0:00 to 0:28, T: fade 0.7 s, Y 214, sat 10)
- 0:00 to 0:08: a deliberately dull white slide, small grey title, then "Agenda" with five bullets appearing about 0.8 s apart and a small linear chart. No sound for these two beats (the audio code mutes them).
- 0:08 to 0:23 (one 14.4 s beat): a blue selection box (8 handles, the colour is `#2b5cff`) selects the title and retypes it with a caret: "This slide is bad." It selects the bullets and deletes them. The chart line bends from linear to exponential. The title is retyped "I can fix it." and scaled up. Then the single word "Better." hard cuts through eight looks at about one per second: Swiss black with a red disc, serif italic on pale blue, green pixel type, pink concentric rings of type, orange extruded 3D letters with a long shadow, chrome letters on a sky, the chrome shattering, then a clean chart.
- Technique: the selection box is one SDF fragment shader (box, 8 handles, rotation knob, marching ants) that can wrap any text block. The 3D "Better." looks come from a real signed distance field of the word: rasterise to a 768x192 canvas, run a Felzenszwalb squared Euclidean distance transform on both axes for inside and outside, store the signed distance in an R32F texture, then extrude or raymarch it.
- Principle: establish the boring baseline, then let a visible tool edit it. The audience learns in 15 s that anything on screen can be selected and changed.
- **Buildable for Koo**: open on a flat, convincing "resume.pdf" page (name, three bullets: Home, Stanford, Seoul). A selection box takes the word "Koo", and the page tilts away. Build the box as one SDF shader quad so it can later wrap a 3D island's projected bounding box.

### 2.2 `tower` "The real chart" (0:28 to 1:13, T: portal-in 3.2 s, Y 150, sat 15)
- T: the white chart slide tilts back in perspective and turns out to be a sheet of paper standing in a sunset sky. The next scene supplies the four corners of the quad every frame, so the transition and the next scene's first camera move are the same motion.
- Beats (4, 5, 7, 9 s): the red data line runs along the floor of the chart, then turns vertical. Caption: "It left the slide in November 2025." The camera climbs alongside a tower of paper while y axis labels printed on the paper ("8 hours", "16 hours", "200 hours") pass by like floor numbers. Sky goes orange, blue, black with stars. The dashed projection continues. Final frame looks down at the cloud deck.
- Technique: the chart's y axis is literally world altitude. One number drives camera height, sky colour and label positions. Paper has translucency and the line throws a shadow.
- Principle: a chart axis becomes a spatial axis; reading the data is the camera move.
- **Buildable for Koo**: sequence 4 below. Plot the real `planeAltitude(u)` from `src/game/core/journeyPath.ts` as a flat chart, then make that curve the flight.

### 2.3 `boat` "Anchor" (1:13 to 1:42, T: fold 3.4 s, Y 95, sat 18)
- T: the previous frame becomes a sheet (the image stays printed on the facets) and is folded in visible steps into a paper boat that drops onto a storm sea.
- Beats: "Your gut expects tomorrow to look like today." Camera dips to a split waterline view with an anchor chain: "That is an anchor." The selection box selects the chain and deletes it; splash; sky warms: "Let go."
- Technique: the slide polygon is clipped by successive fold lines into facets and lit with a 1024 shadow map; ocean and sky are procedural.
- Principle: the previous shot is physical material for the next one.
- **Buildable for Koo**: fold the resume page into the paper plane that flies Home to Korea. The game already has a plane journey; the plane's first frame can be the folded page with "Koo" still legible on a wing.

### 2.4 `loop` "The loop" (1:42 to 2:27, T: wash 2.6 s, Y 151, sat 54)
- T: a foam front sweeps the photoreal sea off the frame and leaves flat yellow print-style motion graphics. This is the most saturated scene, placed straight after a grey one.
- Beats: "AI now writes the code." A fan gauge opens to 26 blades: "And leads 26% of the research." Two meshing gears (the small one turns exactly twice per turn of the big one): "So the next one comes twice as fast." Then a 10 s recursive zoom into an inset card labelled v4, v5 ... v13; each level is a different pattern style, and the zoom accelerates.
- Technique: every number in the caption is a literal count in the geometry (26 blades, 2:1 gear ratio). The recursion is a Droste zoom: the inset is the scene rendered again, scale multiplying per level.
- **Buildable for Koo**: count things the audience can verify. If the film says "3 islands, 2 train lines, 1 plane", draw exactly those and tick the counter in step.

### 2.5 `swarm` "A country of them" (2:27 to 3:12, T: portal-in, Y 73, sat 5)
- T: the colourful frame shrinks to one glowing screen in a black lacquer void.
- Beats: "One." Then "30,000 at once." (screens multiply over a reflective floor). A light burst. Camera rises until the screens are a night city on a planet limb while a counter runs: "Since this slide opened they have thought for 17.4 ...".
- Technique: instancing with reflection; warped Voronoi districts with rivers on the seams; a live counter that makes the hold itself meaningful.
- **Buildable for Koo**: the lit windows of the Seoul island at night as the instanced field; counter of "objects placed by hand".

### 2.6 `dominoes` "Thirty steps" (3:12 to 3:45, T: flaps 2.6 s, Y 160, sat 16)
- T: a split-flap board. The frame is cut into a grid of tiles and each tile flips through intermediate faces to the new picture.
- Beats: numbered white slabs on a desk, each 1.5x the last. "Say each AI builds a successor 1.5 times better." One 14 s beat: domino 1 tips, and the camera tracks along the chain while the world rescales around it: desk, room, house, city, mountains. A large numeral and a physical size read top left: "1 / 1 cm", "10 / 38 cm", "20 / 22 m", "30 / 1.3 km". Last beat pushes into the face of domino 30 until the printed "30" fills the frame.
- Technique: one geometric series (1.5^n) sets slab size, camera distance, fall timing and environment level of detail. It is a powers-of-ten shot with a cause.
- **Buildable for Koo**: sequence 7 below, a geometric pull back from one doorknob to the word.

### 2.7 `calendar` "2027" (3:45 to 4:21, T: slam 1.9 s, Y 182, sat 9)
- T: the "30" blurs and a page slams down with a radial dust ring. The audio code cuts the bed at 24 percent of the transition and holds silence until 55 percent.
- Beats: a top-down wall calendar on red cloth, 365 equal cells: "Every day the same size." Then "Now size each day by how much happens in it." The grid warps into a cartogram where early months compress into a fan and one July day swells to fill the frame. Tooltips tag two dates. Final beat zooms into one day, which contains another whole calendar: "Then a year fits in a day."
- Technique: an area cartogram driven by an exponential weight per cell; self-similar zoom.
- **Buildable for Koo**: a top-down site plan of Home where each plot swells by hours spent building it.

### 2.8 `lamp` "How far you can see" (4:21 to 5:00, T: portal-out 2.8 s, Y 46, sat 14)
- T: the calendar recedes as a framed picture into the dark.
- Beats: a night meadow, one lantern, a tiny label "You". A second lantern "Einstein". Pull back to a river of lights: "Everyone alive". Then 11 s pulling back through nested rock arches, each arch the same shape at a larger scale, into a dawn.
- Technique: labels are tiny on purpose so scale reads; arches are one SDF repeated across scales.
- **Buildable for Koo**: the lamps of the Home village at night, one labelled with the owner's first name in 14 px type, before dawn breaks over all three islands.

### 2.9 `selectall` "Select all" (5:00 to 5:40, T: daybreak 3.4 s, Y 33, sat 7)
- T: the dawn defocuses into large bokeh discs (a 40-tap golden-angle blur with highlights weighted so only bright points bloom into discs), and the discs refocus as city lights on a night Earth.
- Beats: white 16:9 rectangles copy themselves across the globe: "Then every year. Then every month." The selection box frames the planet, then the Sun: "We use one part in twenty trillion of the Sun." Then "Select all." and a swarm of 16:9 sheets closes around the Sun.
- Technique: the unit of construction is the slide rectangle itself; the selection tool from scene 1 returns at cosmic scale.
- **Buildable for Koo**: sequence 8 below. The same selection box that picked a word on the resume later selects a whole island.

### 2.10 `aim` "Aim" (5:40 to 6:25, T: line 2.4 s, Y 77, sat 7)
- T: both frames are squashed to a one pixel horizontal line (three downsampled strips at 160, 20 and 2 px), the line vibrates like a string, then opens into an archery hall where the line is the arrow shaft.
- Beats: "What does it want?" "Miss by one degree." with a mono annotation "10 metres: 17 cm". A 14 s beat follows two diverging rays out of the room, over mountains, past the Moon ("The Moon: 6,700 km"). An OS "Edit" menu appears in space with Undo greyed out: "There is no undo."
- Technique: `miss = tan(1 deg) * distance` is the only animation; the camera rides it.
- **Buildable for Koo**: use the line collapse as the cut into the train: frame squashes to a line, the line is the rail.

### 2.11 `futures` "Two aims" (6:25 to 6:59, T: tear, Y 101, sat 14)
- T: the frame tears down the middle like paper and the halves curl away.
- Beats: a draggable split: grey grid city left, green alpine bay right. "Same power. Different aim." The divider slides until the green world fills the frame: "It is not decided yet."
- **Buildable for Koo**: wipe between wireframe/debug view and the finished world along a draggable-looking divider with handles.

### 2.12 `pile` "You are here" (6:59 to 7:26, T: portal-in, Y 182, sat 13)
- One 12 s beat drops down a tall curve built from every previous scene as stacked sheets, back to the first chart. It prints the viewer's current date under "You are here." Then looks up: "This is the flat part."
- Technique: the whole film is recapped as one object whose shape is the film's thesis.
- **Buildable for Koo**: end card where every shot of the trailer is a tile on the surface of the letters K, o, o.

### 2.13 `questions` "Any questions?" (7:26 to 7:57, T: portal-out, Y 225, sat 3)
- Back to a plain white slide. A text box is drawn and typed: "I have one." then "What do you want?" with a blinking caret. The selection box grows to select the entire frame and tilts it.
- Principle: bookend. It ends on the same boring slide it started with, changed by one line.
- **Buildable for Koo**: the brief already asks for "Koo" first and last. Make the last "Koo" the same flat type as the first, with a caret after it, sitting in a selection box whose handles are the three islands' colours.

### Page counter
The bottom right slide number is not 1, 2, 3. It runs 1, 2, 3, 21, 34, 55, 89, 233, 610 and on to huge values, then back to 1. The furniture of the deck performs the thesis.
**Buildable for Koo**: a timecode or coordinate HUD in the corner that is real: world x, z of the camera in game units, and the current `WorldId`.

## 3. How typography becomes space

1. **Glyphs are instances.** `S3` lays text out on a canvas atlas and draws one instanced quad per glyph with per-instance rect, uv, transform (offset, scale, rotation), alpha, blur radius, clip flag, skew and colour. Because every glyph is addressable, captions rise per word with stagger and a clip mask (`show(p, {style: 'rise', by: 'word'})`), and get a real disc blur (28 taps on a golden-angle spiral) while moving. Visible in every caption still, for example `boat` beat 1 at 3.5 s where the second line is half risen.
2. **Words are distance fields.** The "Better." run shows one word as flat type, extruded solid, chrome and shards within 8 s, all from the same SDF texture.
3. **Printed type lives on surfaces in the world.** Axis labels on the paper tower, numerals on the dominoes, dates on the calendar, "30" filling the frame. Captions sit in screen space top left in Unbounded Light; data labels sit in world space in mono. Two layers, never mixed.
4. **Type is the transition target.** The push into "30" (dominoes beat 3, 3 to 6 s) ends with a glyph filling the frame and then the page slam replaces it.
5. **UI is a character.** The selection box, caret, tooltip and Edit menu are the protagonists. They explain what is happening without a narrator.

**Buildable for Koo**: (a) one SDF texture of "Koo" in the site's display face drives the flat title, an extruded version that islands can sit inside, and a shatter; (b) keep two type layers: screen-space captions in the brand face, world-space mono labels with real numbers from the repo (lobe names such as "telescope bluff", coordinates, cell counts).

## 4. How transitions are engineered

All ten are fragment or small-geometry programs with the signature `(texA, texB, p)`, where A and B are the live framebuffers of both scenes. During a transition both scenes keep rendering; the outgoing scene gets `exit` 0..1 and the incoming one `enter` 0..1 so they can cooperate ("linked").

| Name | Dur | Mechanism | Used at |
|---|---|---|---|
| fade | 0.7 s | crossfade | into office only |
| portal-in | 3.2 s | A becomes a perspective quad inside B; B supplies the 4 corners per frame | tower, swarm, pile |
| portal-out | 2.8 s | reverse: A recedes as a framed picture | lamp, questions |
| fold | 3.4 s | A's polygon clipped by fold lines into shaded origami facets | boat |
| wash | 2.6 s | noise-edged wave lip sweeps, then drains | loop |
| flaps | 2.6 s | split-flap grid, per tile flip with intermediate faces | dominoes |
| slam | 1.9 s | zoom blur, impact, dust ring, paper fibres | calendar |
| daybreak | 3.4 s | 40-tap bokeh defocus, highlight weighted, then refocus on B | selectall |
| line | 2.4 s | both frames collapse to a 1 px line that vibrates, then opens | aim |
| tear | not extracted | paper tear with curling halves and fibres | futures |

Rules I take from this: no transition is reused back to back; each one is motivated by an object in one of the two scenes (paper, water, a departure board, a bowstring); cuts are between brightness extremes (FFmpeg mean luma per scene runs 214, 150, 95, 151, 73, 160, 182, 46, 33, 77, 101, 182, 225, so the film alternates light and dark and saves its darkest stretch, scenes 8 to 10, for the largest scale).

**Buildable for Koo**: implement transitions as `transition(texA, texB, p)` passes in the film runner and budget four: portal-in (resume page into world), flaps (departure board into the train), line (frame into rail) and daybreak (night Seoul into the reveal). Sequence 6 specifies the flaps one.

## 5. Pacing and sound

- **Beat grammar**: a beat is `delay` (0.6 to 3.1 s of settling after a transition), `dur` (4 to 14 s of change) and `hold` (1.2 to 8 s of stillness). Scenes have 2 to 4 beats. The long beat in each scene (10 to 14 s) is always the scale escalation, and it is always the last or second to last.
- **For a 90 s film** the same grammar compresses to roughly 10:1: beats of 0.4 to 1.4 s, one long escalation of 5 to 6 s per act, holds of 6 to 12 frames. Section 8 gives a beat sheet.
- **Caption rhythm**: one sentence per beat, 2 to 7 words, appearing 0.9 to 1.8 s after the picture change, never before it.
- **Sound (from code, not heard)**: a fully synthesised Web Audio engine, no samples. Modal oscillator hits, state variable filters, a pad synthesised by inverse FFT of a Gaussian partial spectrum, noise beds named wind, water, hum, tension, speed. Pitch is defined in semitones from a low D (36.7 Hz). Scenes push continuous parameters (for example speed or tension 0..1) from the same values that drive the picture, and fire `hit(name, {pitch, gain, pan})` events with a rate limiter (18 ms minimum gap, 26 hits per 120 ms). Each transition has its own bed envelope; `slam` cuts to silence around the impact; the first two beats of the talk are silent.

**Buildable for Koo**: drive sound from picture data. Export a JSON event track from the film runner (`{t, name, pitch, gain, pan}` per cell built, per station reached, per flap landed) so the music editor can place hits on exact frames, and leave 8 to 12 frames of silence before the title hit.

## 6. Challenge gallery (`/challenge`)

A curated list of 15 works by other authors, in three categories: Interactive Presentations, Plot-Twist Experiences, Pure-Code Films. What I can state from the catalogue text and the landing pages I opened (bide, Hidden Layers, Mona Lisa in JS, Opus 5.6 in tiles, pelican.ride, Pure-Math GLSL Shaders Museum, Riemann Hypothesis course, Tennis):

| Work | Stated technique (from the gallery's own description) | Buildable for Koo |
|---|---|---|
| Opus 5.6, in tiles | mosaic of tiles forming a title | title "Koo" assembled from the game's own ground tiles |
| Tennis (Not Just Pong) | deadpan 1972 Pong that turns into a WebGL2 trip | the plot-twist structure: stay boring for longer than is comfortable, then break |
| Mona Lisa in JS | 62,430 procedural brush strokes, no image files | paint a Home establishing frame stroke by stroke, coarse to fine, from the rendered frame's colours |
| pelican.ride | SDF raymarching into a single `<pre>` of ASCII | one 12 frame flash of the world as ASCII during the "it is all code" reveal |
| bide | synthesised singing voice, no samples | none adopted; out of scope for picture |
| Hidden Layers | scroll-driven flight through 6 procedural three.js worlds | scroll position as `t`: the same `frame(t)` runner can power a scroll version on the site |
| Pure-Math GLSL Shaders Museum | 454 fragment shaders, no textures | sky and water for the film as pure shaders so 4K renders stay sharp |
| Riemann course, Fermi, Electronics 101, Mars rover, Venn puzzle, Prediction arcade, Sakuga Set, Rubber Hose UI | catalogue entry only, not opened or not launched | none claimed |

Launch status: I pressed "Launch Interactive Demo" on Hidden Layers and Tennis. Each loads a same-site iframe under `/demos/<slug>/`. In six screenshots over about 20 s with wheel and key input, Hidden Layers stayed on its title card and Tennis showed only its first Pong frame before my scroll moved the page, so I did not see either work's main content and make no claim about how they look in motion. The other 13 works were not launched. The gallery was treated as a catalogue of ideas, not as analysed footage.

## 7. Eight original sequences for "Koo: The World Premiere"

Shared conventions: `k(t, a, b)` is a clamped 0..1 window, eased where stated. World units and coordinates are the game's. Data sources are named by file so the director can import rather than copy. Suggested slots refer to the 90 s beat sheet in section 8.

### S1. Epicycles write "Koo", and the same numbers become the three coastlines (prototyped)
- **Idea**: three closed curves drawn by rotating circles spell K, o, o. Their Fourier coefficients then slide to the coefficients of the Home, Stanford and Korea shorelines. The letters do not dissolve into islands; they are re-tuned into them.
- **Storyboard (12 s)**: 0.0 to 0.4 black, one dot. 0.4 to 4.2 three chains of 14 circles each trace K, o, o left to right, staggered by 0.5 s, cream line on navy; HUD shows the series. 4.2 to 5.0 circles fade, the word holds. 5.0 to 8.2 morph, low harmonics first so each blob finds its island's mass before the coves and corners crackle in. 7.4 to 11.0 camera tilts from plan view to a 38 degree game view while day breaks. 8.0 to 10.6 outlines extrude into floating slabs with tapered rock undersides, Home first. 10.2 to 11.5 labels HOME, STANFORD, KOREA track in. 11.5 to 12.0 hold.
- **Algorithm**: resample each contour to N = 256 points at equal arc length, counter-clockwise. Rotate the island's start index to minimise summed squared distance to the letter. `c_k = (1/N) * sum z_n * exp(-2*pi*i*k*n/N)` for `|k| <= 40`. Draw: sort by `|c_k|`, chain the largest 14 as circles, trace the partial sum. Morph: `c_k(t) = mix(letter_k, shore_k, smoothstep(sat(2.2*m - 1.2*|k|/40)))`.
- **Sketch**: one `LineSegments` for all circles; trace as a ribbon mesh with `setDrawRange`; island as a rebuilt `BufferGeometry` (cap from `ShapeUtils.triangulateShape`, two side rings, one apex) with flat shading. For final quality move the reconstruction to a vertex shader: upload 81 coefficient pairs per island as a uniform array, attribute `s` per vertex, sum in GLSL, so the morph costs nothing on the CPU.
- **Data**: `HOME_LOBES` via `lobedLoop` (`src/game/core/coast.ts`, `homeIsland.ts`), `STANFORD_SHORE` (`src/shared/stanford-ground.ts`), `KOREA_SHORE` (`src/game/core/koreaDistrict.ts`).
- **Slot**: opening, 0:00 to 0:10.

### S2. A* builds Home, and the solved path is the dolly track (prototyped)
- **Idea**: the island does not fade in. A search explores it, and every cell is constructed at the step the algorithm reached it. The answer to the search is the camera move.
- **Storyboard (14 s)**: 0 to 1 the Home coast as 4,473 faint dots in plan view; HUD "start airport spit, goal telescope bluff". 1 to 5.2 A* runs, accelerating: open set gold, closed set blue rising slightly with g cost; a four digit closed counter fills the lower right. 5.4 to 6.8 the path is read back from goal to start along the back pointers, cream. 6.8 to 10.8 a second wave floods outward from the road: each cell grows to terrain height with overshoot, takes its colour (sand, grass, wood, rock), grows its rock root; houses pop beside the road 5 units behind the wave; sky turns to day; camera lifts to a three-quarter orbit. 9.6 to 14 the camera blends onto the path and rides it; at 12.6 "Koo" sets in the corner.
- **Algorithm**: 8-connected grid at 1 unit over the real lobed coast. Step cost from a hashed value-noise field (thickets cost up to 10). A* with octile heuristic (admissible since minimum cost is 1). Store `open`, `close` step per cell. Then multi-source Dijkstra from path cells gives each cell a build time. Frame at t: `step = pow(k(t,1,5.2), 1.6) * steps`, a cell is closed if `close < step`; `flood = ease(k(t,6.8,10.8)) * maxDist`, build amount `sat((flood - cell.flood)/6)` through an out-back ease.
- **Sketch**: one `InstancedMesh` of boxes with origin on the top face so `scale.y` grows the root downward; per instance colour. For the final film put `close`, `flood`, height and colour id in instanced attributes and compute the transform in the vertex shader from a single `uStep` and `uFlood`, so 60 fps export is trivial and the same shader runs on Stanford and Korea masks. Camera: `CatmullRomCurve3` through every fifth path cell, position `getPointAt(u) - 12*tangent + (0, 9, 0)`, look at `getPointAt(u + 0.16)`.
- **Upgrade for production**: replace the box houses with the game's real building positions and let each real mesh scale up when the wave reaches its cell.
- **Slot**: act one, 0:14 to 0:26.

### S3. The line map relaxes into Seoul
- **Idea**: a clean octilinear subway diagram (coloured lines, white station rings, labels) sits on white. It is the Korea island: the stations slide from their schematic positions to their true positions, the line for the river thickens into the Han, and the diagram's white ground drops away as the island extrudes.
- **Storyboard (9 s)**: 0 to 1.5 diagram draws station by station in route order, 3 frames per station, a mono counter of stations. 1.5 to 2.2 hold; caption "Line 1". 2.2 to 5.5 relaxation: each station moves from schematic to world position, staggered by graph distance from the interchange; line segments stay attached; 45 degree bends melt into the real curves; the blue line widens from 2 px to the river's width. 4.5 to 7.5 camera tilts down to street level while station rings become the actual station props and labels rotate to lie on the ground. 7.5 to 9 a train enters on the line that was just a stroke.
- **Algorithm**: schematic layout = project true station positions to a grid, then snap each edge direction to the nearest multiple of 45 degrees by a few iterations of constraint relaxation (keep topology, minimise displacement). Animation is the inverse: `pos_i(t) = mix(schematic_i, world_i, ease(sat((m*(D+1) - d_i))))` where `d_i` is BFS hops from the hub and D the maximum. Lines are polylines resampled to equal arc length in both states so they interpolate point to point.
- **Data check**: the game's subway (`src/game/core/subway.ts`) is one line (`LINE_COLOR = "#8a5cb8"`) with three stations: plaza, pier, airport. That is too sparse for a diagram on its own, so the diagram's other strokes and stops must be other real Korea features drawn in map style: the Han as the blue line, the promenade and the lifting bridge at `KOREA_RIVER_MOUTH`, the three market stalls at `KOREA_MARKET.stalls`, the ferry lane from `hanRiver.ts`. Nothing invented; only the drawing style is a metro map.
- **Sketch**: lines as `Line2`/fat-line meshes with width uniform in pixels at m = 0 and in world units at m = 1 (`mix(px * pixelWorldSize, worldWidth, m)`); stations as instanced ring SDF quads; river width from `src/game/core/hanRiver.ts`; the three stations and line colour from `src/game/core/subway.ts`; coast from `KOREA_SHORE`. White ground plane alpha goes to 0 with a dither so the island's real surface shows through.
- **Slot**: Korea act, 0:44 to 0:52.

### S4. The altitude chart is the flight
- **Idea**: the tower scene's lesson. A plain white chart card: x axis "Home to Seoul", y axis "altitude". The curve is the game's actual `planeAltitude(u)`. The card tilts back, the plotted curve stays where it is in space, and it is the flight path between the islands; the axis ticks are cloud layers.
- **Storyboard (8 s)**: 0 to 1.2 the curve draws left to right on a white card with a small plane glyph at its head; mono label with the live value. 1.2 to 2.8 portal-in: card rotates about its bottom edge to lie in the world's vertical plane through both islands; white fades to sky; gridlines become thin cloud sheets at those altitudes. 2.8 to 6.5 camera leaves the side-on chart view and swings behind the plane, which is now a mesh at the head of the curve; the already drawn part of the curve is its contrail. 6.5 to 8 touchdown at `PLANE_TOUCHDOWN = 0.945`; the y label reads 0.
- **Algorithm**: sample `journeyPose(u)` and `planeAltitude(u)` at 256 values of u; chart space is `(u * L, altitude)`; world space is the pose. Because the chart plane is chosen to contain the Home to Korea chord, the chart to world map is a single rigid transform plus the lateral deviation of the path, blended in with `k(t, 1.2, 2.8)`.
- **Sketch**: contrail as a ribbon with `setDrawRange`; card as a quad whose shader crossfades white to transparent; clouds as instanced soft discs on planes `y = tick_i`; camera `lerp` between an orthographic-looking side view (long lens, fov 8) and a chase view (fov 50) so the flat chart reads as flat.
- **Slot**: the Home to Korea bridge, 0:38 to 0:44.

### S5. The coastline equation, term by term
- **Idea**: Home's shape is literally a formula in the repo: an ellipse times one plus a sum of ten Gaussians. Put the formula on screen and let each term push out its headland or bite its cove as it lights.
- **Storyboard (7 s)**: 0 to 0.8 a plain ellipse (42 by 32) in plan view and the line `r(phi) = 1 + sum a_i * exp(-((phi - phi_i)/w_i)^2)`. 0.8 to 4.8 ten beats of 0.4 s: term i glows, its glyphs fly from the formula to angle `phi_i` on the coast and land as a world-space label ("garden point", "telescope bluff", "airport spit", "north-east cove" ...), and the coast bulges or notches there with an out-back ease. 4.8 to 7 the finished outline extrudes and S2's flood can begin from here.
- **Algorithm**: `scale(phi, t) = 1 + sum_i a_i * e_i(t) * exp(-d_i^2)` with `e_i(t) = outBack(k(t, 0.8 + 0.4i, 1.2 + 0.4i))`. Exactly `lobeScale` from `coast.ts` with a per-term envelope.
- **Sketch**: a 256 vertex line loop whose vertex shader evaluates the sum from `uniform vec3 lobes[10]` (at, amp, width) and `uniform float env[10]`; labels as instanced glyph quads whose per-glyph start is the formula position and end is the coast position (per glyph stagger 1 frame).
- **Slot**: can replace the first 3 s of S2, or serve as a 4 s insert at 0:12.

### S6. Departure board cut
- **Idea**: the game moves between worlds by train and plane. A split-flap departure board is the motivated version of the reference's flaps transition: the board first reads as a board, then every flap is a tile of the next shot.
- **Storyboard (2.6 s)**: 0 to 0.5 the outgoing frame is already divided by hairlines into a 32 by 18 grid. 0.3 to 1.6 rows flip from the top, each tile cycling 2 to 4 intermediate faces showing white-on-black characters; for 10 frames the middle rows spell `HOME  STANFORD  SEOUL` with platform numbers and the real `lapSeconds` of the rail. 1.4 to 2.6 the last flip of each tile lands on its piece of the incoming frame; flips settle left to right like a wave.
- **Algorithm**: per tile `id`, start time `t0 = 0.25*row/rows + 0.2*hash(id)`, flips `n = 2 + floor(3*hash2(id))`, phase `f = sat((p - t0)/span) * n`; face index `floor(f)`, hinge angle `fract(f) * pi`. Upper half shows the current face, lower half the next, foreshortened by `cos(angle)` with a shadow term.
- **Sketch**: one fullscreen fragment shader with `texA`, `texB`, a glyph atlas and `p`; uv to tile, tile-local y decides which half; no geometry needed. Emit one audio event per landing flap for the sound editor.
- **Slot**: 0:26, Home to Stanford.

### S7. Thirty steps back from a doorknob
- **Idea**: a geometric pull back with a cause. Start on one object at 2 cm scale. Each step multiplies the field of view width by 1.5. A numeral counts steps, a mono label gives the true width in metres. After about 22 steps the three islands are in frame; a few more and they are sitting in the counters of the letters of a colossal "Koo".
- **Storyboard (8 s)**: steps land on a fixed rhythm that accelerates slightly: 0 to 2.5 steps 1 to 8 (doorknob, door, house front), 2.5 to 5 steps 9 to 18 (street, village, Home island with rail), 5 to 7 steps 19 to 26 (all three islands, the plane route as a thin arc), 7 to 8 steps 27 to 30: the islands are revealed to be inside the two o's and the bowl of the K. Hold 12 frames.
- **Algorithm**: `width(n) = 0.02 * 1.5^n` metres, camera distance `d = width / (2 * tan(fov/2))`; continuous `n(t)` is a staircase smoothed with an ease so each step has a 3 frame snap. Camera target interpolates from the object to the world centroid with weight `sat((n - 8)/14)`. The giant word is the "Koo" SDF extruded, placed so each island's centroid is at a counter centre; its scale is fixed by step 30.
- **Sketch**: level of detail by step: instanced props fade below 2 px. Letters use a fog-lit matte material so they read as architecture at distance. HUD numeral in the display face top left, exactly where the reference puts its count.
- **Slot**: climax, 1:04 to 1:12.

### S8. Select all: the world is a document
- **Idea**: the reveal that this is a portfolio. The blue selection box from the opening returns in 3D, selects an island, and a plain properties panel shows what it is.
- **Storyboard (9 s)**: 0 to 1 gameplay-looking orbit of Stanford. 1 to 2 a cursor arrives; the selection box snaps round the island's projected bounds with out-back overshoot; handles at the corners. 2 to 4.5 a panel types, mono: `type: project`, `title: ...`, `year: ...` (real entries from the site's content). 4.5 to 6 box widens to all three islands: `selected: 3`, then `author: Koo`. 6 to 7.5 portal-out: the whole world recedes into a rectangle on the white resume page from the opening, sitting where a thumbnail would. 7.5 to 9 the page is blank except "Koo" and a caret. Cut.
- **Algorithm**: project the 8 corners of each island's bounding box to NDC each frame, take min and max, pad 12 px; draw the box as an SDF quad in screen space (box outline, 8 handles, dashed pattern scrolling with `t`). Typing is `text.slice(0, floor(k * len))` with the caret blink a function of `t`, not of the clock. Portal-out is the film runner's transition with the page scene supplying the quad corners.
- **Sketch**: box shader: `d = sdBox(p, half) ; line = smoothstep(w, 0, abs(d))`, handles as `sdBox` at the 8 anchor points, colour `#2b5cff` family swapped for the brand accent. Panel as screen-space glyph instances.
- **Slot**: 1:14 to 1:24, followed by the end title.

## 8. A 90 second beat sheet using these

| Time | Shot | Transition in |
|---|---|---|
| 0:00 to 0:10 | S1 epicycles write Koo, letters become islands | from black, silence for the first 12 frames |
| 0:10 to 0:14 | S5 coastline equation (short form, 5 terms) | match cut on the Home outline |
| 0:14 to 0:26 | S2 A* builds Home, ride the path | continuous |
| 0:26 to 0:38 | Stanford gameplay beats (other crews) | S6 departure board |
| 0:38 to 0:44 | S4 altitude chart becomes the flight | card slides in over the last Stanford frame |
| 0:44 to 0:52 | S3 line map relaxes into Seoul | plane banks, frame whites out to the diagram |
| 0:52 to 1:04 | Seoul night gameplay beats (other crews) | line collapse into the rail |
| 1:04 to 1:12 | S7 thirty steps back to the word | daybreak defocus |
| 1:12 to 1:24 | S8 select all, world into the page | continuous |
| 1:24 to 1:30 | "Koo" with caret, URL | hold |

Light and dark alternate as in the reference: navy (S1), day (S2), warm day (Stanford), white (S4, S3), night (Seoul), dawn (S7), white (S8).

## 9. Prototypes

Both are single HTML files with no build step. Serve the repo root (`python3 -m http.server 8765`) and open the path, or add `?cdn` to load three.js 0.181.2 from jsDelivr instead of `/node_modules`. `?t=7.5` renders that frame. `window.__film.seek(t)` and `window.__film.duration` are exposed for frame-by-frame capture. Without `?t` a scrubber is shown. Nothing reads the clock; there is no `requestAnimationFrame` loop.

| File | Still | What it shows |
|---|---|---|
| `prototypes/koo-epicycles.html` (12 s) | `prototypes/koo-epicycles.t03.00.png`, `prototypes/koo-epicycles.t10.80.png` | S1 complete: DFT of letters and the three real shorelines, epicycle chains, low-to-high harmonic morph, extrusion, labels |
| `prototypes/astar-build.html` (14 s) | `prototypes/astar-build.t03.40.png`, `prototypes/astar-build.t09.60.png` | S2 complete on the real Home coast: A* with open and closed sets, back pointer read-out, Dijkstra build wave, path camera |

Known limits: lines are 1 px GL lines except the trace ribbon; terrain heights and houses in the A* prototype are procedural stand-ins, not the game's meshes; the layout of the three islands in the epicycle prototype is film framing, not world coordinates; type is system fonts in HTML, to be replaced by the film's glyph system.

## 10. Attachments

Reference contact sheets (my own screenshots of the public page, captured as described in section 0; not committed):

- scene 1 office (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/b4df2e36-2a11-4f8f-b630-2b0e42cb4c7e/00_office.jpg
- scene 2 tower (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/6fdfe4c4-df6d-48df-b0ac-db0575b85476/01_tower.jpg
- scene 3 boat (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/d8d17d38-66c7-4b62-88db-48f467fbd624/02_boat.jpg
- scene 4 loop (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/8e5f017a-3e43-4a4d-8bb7-1d47e252e0bb/03_loop.jpg
- scene 5 swarm (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/1fe37289-ae18-409e-ac1c-80582c0dfb1c/04_swarm.jpg
- scene 6 dominoes (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/6c3a670e-f96e-4985-8bf9-2b22c7e0a710/05_dominoes.jpg
- scene 7 calendar (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/06e238bd-190d-4712-a338-cbd4e58772d6/06_calendar.jpg
- scene 8 lamp (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/d9b61914-afdf-4fd2-a564-5dd73297fd10/07_lamp.jpg
- scene 9 selectall (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/e2c1d007-99bb-4aac-a477-2ef043775e65/08_selectall.jpg
- scene 10 aim (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/27063840-707f-47cd-b84c-267a9424c6c2/09_aim.jpg
- scene 11 futures (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/58bddb8e-27d1-43a7-b0ea-9c0bc8d7d096/10_futures.jpg
- scene 12 pile (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/fe175abf-5005-413b-8ad5-3f085366ca06/11_pile.jpg
- scene 13 questions (transition frames first, then beats; labels are scene_beat_seconds): https://app.devin.ai/attachments/47e866fe-d107-4b28-b466-4b89f18eaf1a/12_questions.jpg
- prototype S1 koo-epicycles, 8 frames at t = 1.5, 3, 4.6, 6, 7, 8.8, 10, 12 (own render, earlier camera distance): https://app.devin.ai/attachments/ccff2a4e-e280-48f0-b6b6-5608d19dade9/epi_sheet.jpg
- prototype S2 astar-build, 8 frames at t = 0.5, 3, 5, 6.5, 8, 9.5, 11.5, 13.6 (own render, before final tuning): https://app.devin.ai/attachments/6b8a938a-8202-49df-b5c5-b6ee0a3d6650/as_sheet.jpg
- challenge gallery: 8 showcase landing pages, two screenshots each: https://app.devin.ai/attachments/f4220a90-3bb5-4932-85f3-226055d8765d/13_challenge_demos.jpg
- challenge gallery: Hidden Layers and Tennis after pressing Launch: https://app.devin.ai/attachments/6dc8e062-a67c-4400-aec7-e761da8a464f/14_launched_demos.jpg
