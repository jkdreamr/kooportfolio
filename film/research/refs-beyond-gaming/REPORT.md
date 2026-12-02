# Reference research beyond gaming (label: refs-beyond-gaming)

Scope: non-game references for "Koo: The World Premiere". Every section ends in something to build in our world. Rule from `film/README.md` respected throughout: the only added on-screen text is "Koo"; all other text must already exist inside the world; no URL, CTA or browser chrome.

## 0. What was actually inspected, and how

Method: each video was played in the session's Chrome through its public player page (YouTube or X, logged out). A Playwright script seeked the `<video>` element and took a screenshot of the player at fixed steps. Frames were tiled into timestamped contact sheets and read by eye. A mean absolute luma difference between consecutive samples was used only as a hint for where cuts are. Nothing was downloaded with a ripper, and no frames are in this repo.

Limits that apply to every claim below:

- Sampling was 0.5 s (0.25 s for Nike). This is NOT frame-by-frame. Shot boundaries are accurate to the sample step. Speed ramps shorter than one step cannot be seen.
- **No audio was captured or analysed for any reference.** Nothing below about music or sound is an observation. Where audio matters, it is labelled "design rule" (my proposal) or "documented" (someone else's statement, with link).
- YouTube returned a player error ("Something went wrong") after roughly 60 s of scripted seeking in three captures. Those ranges are listed as not inspected.

| Reference | Source | Inspected range | Step | Not inspected | Contact sheet |
|---|---|---|---|---|---|
| Right Up Our Alley (JayByrd Films, 2021, 87.96 s) | https://www.youtube.com/watch?v=VgS54fqKxf0 | 0-60.0 s, 67.5-87.5 s | 0.5 s | 60.5-67.0 s | https://app.devin.ai/attachments/a9f7091f-ed3a-4113-9c7f-057cba0214d1/alley_sheet.jpg |
| Bruno Simon portfolio launch (X video, 167.2 s, 1920x1080) | https://x.com/bruno_simon/status/1998361646939689235 | 0-45 s | 0.5 s | 45-167 s | https://app.devin.ai/attachments/2aad01cf-a19b-4928-ad02-6b7430d91f44/bruno_sheet.jpg |
| WoraWork island portfolio launch (X video, 74.9 s, 1280x720) | https://x.com/WoraWork/status/1996938623615451497 | 0-74.5 s | 0.5 s | none | https://app.devin.ai/attachments/dba2e7dd-019d-4dba-b046-fcbe223a1bd8/wora_sheet.jpg |
| Nike "You Can't Stop Us" (Wieden+Kennedy, 2020) | https://www.youtube.com/watch?v=GbQomqb28os | 0-59.75 s | 0.25 s | 60-90 s | https://app.devin.ai/attachments/c250bfd5-09b3-4d97-9639-f73d81b589bf/nike_sheet.jpg |
| The Chemical Brothers "Star Guitar" (dir. Michel Gondry, 238.6 s) | https://www.youtube.com/watch?v=0S43IwBF0uM | 0-61.0 s | 0.5 s | 61.5 s to end | https://app.devin.ai/attachments/fea5955a-2865-43f2-b099-ddac2b522ece/star_sheet.jpg |
| Tesla "Flying Through Giga Berlin" (177.9 s) | https://www.youtube.com/watch?v=7-4yOx1CnXE | 0-60.5 s (480p player, small thumbnails) | 0.5 s | 61 s to end | https://app.devin.ai/attachments/599d8862-42fa-4685-8f72-2b56abe774bb/giga_sheet.jpg |

Read about but NOT watched (secondary sources only, used for distribution facts, never for shot claims): Apple "Don't Blink", Cluely launch, iAgent launch, fly.pieter.com, Sam O'Hare "The Sandpit", "Panic Room" titles, Drawquarium. Red Bull FPV, BUCK, Ordinary Folk, ManvsMachine, Builders Club, The Mill, Territory and Ash Thorp were in the brief and were not reached in the time budget. They are not cited anywhere below.

X engagement numbers are what the public post page showed on 2026-12-01.

## 1. X video specs (verified 2026-12-01)

Three official pages, and they do not fully agree. Quote the page, not a blog.

| Property | Regular account, x.com/app | Premium, x.com/app | X API (upload endpoint) |
|---|---|---|---|
| Max duration | 140 s | under 4 h at 1080p; 2-4 h allowed at 720p | 20 min default; 125 min Premium/verified |
| Max file size | 512 MB | 16 GB | 8 GB default; 16 GB Premium/verified |
| Max resolution | 1920x1200 (or 1200x1900) | same page limit; 1080p playback | 1280x1024 |
| Frame rate | max 40 fps | max 40 fps | max 60 fps; 30 or 60 recommended |
| Bitrate | max 25 Mbps | max 25 Mbps | min 5,000 kbps video, 128 kbps audio recommended |
| Aspect | 1:2.39 to 2.39:1 | same | 1:3 to 3:1; 16:9 or 1:1 recommended |
| Codec | MP4/MOV on web | same | H.264 High Profile, YUV 4:2:0, progressive, closed GOP, PAR 1:1, AAC-LC mono/stereo (no HE-AAC) |

Sources:
- https://help.x.com/en/using-x/x-videos (140 s and 512 MB; Premium under 4 h, 16 GB; 32x32 min, 1920x1200 max; 40 fps; 25 Mbps; 1:2.39 to 2.39:1; "videos 60 seconds or shorter will automatically loop").
- https://docs.x.com/x-api/media/quickstart/best-practices (API column; also: "Subscribed users can upload a 1080p video and get 1080p playback. Unsubscribed users can upload a 720p video and get a 720p playback.").
- https://help.x.com/en/using-x/x-premium says Premium uploads are "up to ~3 hours long and up to 8GB (1080p)" on x.com and iOS. This conflicts with the 4 h / 16 GB figure on the x-videos page. Both are far above our needs, so the conflict does not affect us.

Observed, not documented: the logged-out web player served Bruno Simon's video at 1920x1080 and WoraWork's at 1280x720. That matches the "subscribed gets 1080p, unsubscribed gets 720p" line. I could not confirm either account's subscription status, so treat the match as consistent, not proven.

Not found on any official page: an exact H.264 level, a statement about 4K, or the delivery bitrate of the 1080p rendition. The API page lists a 1280x720 rung at 2048 kbps video; I found no published figure for 1080p.

Decisions for our master:

1. Runtime. A regular account is hard-capped at 140 s on web, so 60-120 s fits any account. 60 s or less auto-loops. That is a real fork: a 60 s cut that starts and ends on "Koo" loops into itself; a 61-120 s cut stops on its last frame. Recommendation: build the main cut at 75-100 s, and make the last frame and the first frame the same "Koo" composition anyway so a 58-60 s cutdown loops seamlessly.
2. Encode. 1920x1080, 30 fps, H.264 High, yuv420p, closed GOP, AAC-LC stereo 48 kHz, under 25 Mbps. 60 fps is above the 40 fps limit on the web help page even though the API allows it, so 30 fps is the only rate valid under both pages.
3. Posting account. If the posting account is not subscribed, viewers get 720p. Fine detail (thin viaduct rails, small Hangul signage, NPC faces) must survive 720p at about 2 Mbps. Test every hero shot downscaled to 1280x720 at 2 Mbps before lock.
4. Because X re-encodes hard, avoid full-frame fine noise (film grain, dense confetti, rain) on the fastest shots. Keep fast motion on large flat-shaded shapes, which our low-poly world already is.

## 2. Right Up Our Alley: one take, organised by light and thresholds

Shot list (single continuous FPV take as far as 0.5 s sampling shows; no cut found in inspected ranges):

| Time | What the camera does | Light |
|---|---|---|
| 0.0-4.0 | High over a night street, descending toward the building | dark |
| 4.5-5.5 | Neon "BRYANT LAKE" sign fills upper frame and is legible for about 1 s | dark with red neon |
| 6.0-7.0 | Through the front door; the door frame covers most of the picture at 6.5 | dark |
| 7.0-9.0 | Low over restaurant tables | dark warm |
| 9.5 | Turns a corner into the lanes | bright |
| 10.5-13.5 | Floor height, alongside a rolling yellow ball (ball in frame 12.0-13.5) | bright |
| 13.5-17.5 | Skims the lane surface toward the pins, then banks | bright |
| 17.5-24.5 | Wide pass over lanes; "BRYANT-LAKE" wall sign readable 23.0-24.5 | bright |
| 25.0-26.0 | Over the pin deck and down behind it | bright to dark in 2 samples |
| 26.0-31.5 | Backstage machinery corridor, slow | dark green |
| 32.0-33.5 | Workshop with a person | lit |
| 34.0-34.5 | Dark doorway fills frame | black-ish |
| 35.0-39.0 | Back out over lanes | bright |
| 39.5-41.5 | Close orbit of a bowler in mid-throw, ball visible at 40.0 | bright |
| 42.0-47.5 | Long straight run down a lane | bright |
| 48.0-57.5 | Weaves through seated people, faces within about a metre at 50.0-51.5 | bright warm |
| 58.0-60.0 | Bar | dark |
| 60.5-67.0 | NOT INSPECTED | |
| 67.5-73.5 | Dim room with red seats | dark |
| 74.0 | Squeezes through a small opening, bright lanes visible through it | dark frame, bright hole |
| 74.5-78.5 | Out into the lanes, lines up on one lane, speed rises | bright |
| 79.0 | Ten pins dead centre | bright |
| 79.5-80.0 | Impact: full-frame blur, then dark | |
| 80.5-85.5 | Camera rests among fallen pins, a pin in macro, held about 5 s | dark blue |
| 86.0 | Black | |

Findings:

- Structure is a light alternation, not a list of rooms: dark 0-9, bright 9.5-25, dark 26-34.5, bright 35-57.5, dark 58-74, bright 74.5-79, dark 80.5 to end. Seven zones in 88 s, 5 to 22 s each. Every zone change happens at a physical aperture (front door 6.5, pin deck 25.5, doorway 34.5, window 74.0).
- The place is named twice by existing signage (4.5-5.5 and 23.0-24.5), never by an added title.
- The film returns to the same hero space three times (lanes at 9.5, 35.0, 74.5) from three different entrances. The repeat is what makes the geography readable.
- Scale: starts above rooftops, ends with a bowling pin larger than the frame. Mega to macro in one move, with the last 5 s static.
- The ending is foreshadowed. The ball-chase at 10.5-13.5 teaches the viewer what a lane run means; at 75-79 the camera becomes the ball.
- Slow sections exist (26-31.5 backstage). The film is not uniformly fast; the dark zones are the slow ones.

Build for Koo:

1. **Light-zone plan for our one-take section.** Lay out the Home island pass as alternating zones with a threshold at each change: exterior dusk (dark) into town hall door, music room (warm bright), out a window into the plaza (dusk), into the movie theater (dark, only the screen lit), out through the screen into the stadium under floodlights (bright). Target 4 to 6 s per zone, shorter than the alley because our whole film is 60-120 s.
2. **Signage instead of titles.** The world already has text (stadium scoreboard, theater marquee, subway station signs, Hangul announcements boards). Fly close enough that each is legible for 1 s at 720p, exactly as the neon sign is at 4.5-5.5. This is how each island gets named without breaking the "only Koo" text rule.
3. **Three entrances to one hub.** Pick one hub per film (the viaduct station or the Home plaza) and pass it three times from different directions and heights. Third pass is the launch into the finale.
4. **Become the projectile.** Early: follow a rowing shell, a basketball, a golf ball or a Go stone from outside for 3 s. Finale: the camera takes that object's path. Strongest candidate: early shot tracks a golf ball off the Stanford tee; the final move is the camera on the same arc, landing on the stargazing hill where "Koo" is.
5. **Macro stop.** End the fastest run on a static macro held 3 to 5 s. Candidate: a Go stone on the board in the Go room, with the stone's white face becoming the white of the closing "Koo" card.

## 3. Tesla Giga Berlin: thresholds and following a line

Inspected 0-60.5 s at 480p. Thumbnails are small; I can describe path and density, not fine detail, and I cannot rule out hidden cuts.

| Time | Camera |
|---|---|
| 0.0-6.0 | Roof-height skim over rows of parked cars; a hood logo passes directly under the lens at 3.5-4.5 |
| 6.5-12.5 | Open tarmac, low and fast, almost empty frame; one blue car at 12.5 |
| 13.0-15.0 | Approaches the factory wall |
| 15.5 | Through an opening; half the frame is dark door edge |
| 16.0-18.5 | Inside, above racks of parts |
| 19.0-21.0 | Wide of the hall |
| 21.5-28.0 | Along a press line, orange machinery on the left |
| 28.5-47.0 | Through robot cells; densest at 43.0-45.0 where structure surrounds the lens on all sides |
| 47.5-50.0 | Orange robot arms close to lens |
| 50.5-52.5 | Follows a conveyor in a straight line |
| 53.0-60.5 | High, looking down on assembly racks |

Findings:

- Density is deliberately alternated: crowded (cars 0-6), empty (tarmac 6.5-12.5), crowded (factory 16 on). The empty 6 s makes the interior feel denser.
- The camera spends long stretches locked to a production line (press line 21.5-28, conveyor 50.5-52.5). The line supplies direction, so the viewer never asks where we are going.
- First recognisable brand mark arrives at 3.5 s as a physical object under the lens.

Build for Koo:

6. **Empty beat before each island.** The jet or train crossing between islands is our tarmac: 2 to 3 s of near-empty sky with one small object (the jet, or the far island), then the dense arrival. Do not fill the transit with clouds and birds.
7. **Ride the line.** Use the viaduct rail and the Seoul subway track as the conveyor: camera locked 1 m above the rail, train car ahead, for 3 to 4 s. The Han river bridge deck is a second line. Stanford's rowing lane buoys are a third.
8. **Robot-cell squeeze.** Our densest geometry is the subway interior and the math/CS lab. Fly through the subway car lengthwise between the grab handles (handles pass both sides of lens), exit through the end door onto the platform.

## 4. Nike "You Can't Stop Us": the seam, and a three-part rhythm

Whole film is a vertical centre split; left and right are different footage whose shapes line up at the seam.

| Time | Content | Average shot |
|---|---|---|
| 0.0-4.75 | Runner at a start line. Right half holds; left half swaps to a different athlete at 1.5 and back at 3.5. One body, two people. | |
| 5.0-8.5 | Team line-ups | |
| 9.0-10.25 | Wheelchair athlete | |
| 10.5-12.5 | Face close-up, two faces making one | |
| 13.0-13.5 | Feet at sprint start | |
| 14.0-17.0 | Beach runner left, gymnast right; the horizon is one continuous line | |
| 17.5-19.5 | Tennis, football slide | |
| 20.0-23.5 | Skateboarder in black left; at 23.0 the right half becomes a different skater; road edge is continuous | 0-23.5: 9 setups, about 2.6 s each |
| 24.0-26.5 | Falls and injuries, 5 setups | about 0.5 s each |
| 27.0-41.5 | Athlete on the floor, empty stadium (29-30), cleaner in empty stands (30.5-31.5), training in a doorway, kneeling teams, a speaker at a podium | about 3 s each |
| 42.0-56.5 | Celebrations. Changes at 42, 43.25, 44.5, 45, 46.25, 47.5, 48.25, 49, 50, 50.5, 51.5, 52.5, 53.25, 54, 55, 56 | 16 setups in 14.5 s, about 0.9 s each |
| 57.0-59.0 | Black card, white type; a red strike edits one word at 58.0 | |
| 59.5 | Logo | |

Findings:

- The match is carried by one continuous line across the seam (horizon, road edge, a spine). The subjects differ completely; the line does not.
- The first 4.75 s is one composition with only half the frame changing. A viewer scrolling past sees a normal shot, then sees it is wrong. That is the scroll-stop.
- Rhythm is three blocks: medium (2.6 s), slow (3 s, emptiness), fast (0.9 s). The fast block is the last 15 s before the card. The slow block has empty venues, which is what gives the fast block its release.
- The end card changes one word in place. Text that is edited on screen is read twice.

Build for Koo:

9. **Island seam shots.** Three or four 1.5 s split-frame shots where a line continues across two islands: Han river bridge deck left joins the inter-island viaduct right; Stanford rowing lane joins the Seoul subway track; Hoover Tower shaft bottom half joins Namsan Tower top half; stadium yard line joins the basketball court baseline. Use them in the middle of the film as the "three places, one world" statement, then drop the device.
10. **Half-frame swap as a hook alternative.** Hold one framing of the Koo avatar centred, walking toward camera, and swap only the background half every 1.2 s: Home, Stanford, Korea. Body stays. Test this against the paper-rip as the first 3 s.
11. **Three-block cut plan.** For a 90 s cut: 0-35 s medium (2.5 s average, one-take feel), 35-55 s slow (stargazing hill, empty stadium at night, empty subway platform, 3 to 4 s each), 55-80 s fast (0.8 to 1.0 s cuts of every activity: rowing, badminton, skate, golf, Go, kitchen, photo booth), 80-90 s "Koo". 
12. **One-word edit is not available to us** (text rule), but the same effect is: the white 2D portfolio page at the start and the white "Koo" card at the end are the same white. Rip into it at the start, and let the world fold back into it at the end.

## 5. "Star Guitar": the landscape is the timeline

Inspected 0-61 s. One side-window train view, pillarboxed, no cut found.

| Time | Content |
|---|---|
| 0.5-7.5 | Fields; trackside poles wipe through frame as blur (seen at 1.0, 2.5, 7.5) |
| 8.0-15.5 | White tanks and a water tower enter |
| 16.0-44.0 | Industrial yard; the same tower, tank and pylon shapes recur at near-regular spacing (tower near 16.5, 20, 24.5, 28.5) |
| 44.5-48.5 | Embankment wall rises and fills the frame; near black at 49.0 |
| 49.5-53.0 | New terrain seen through a passing train and fence |
| 53.5-61.0 | The same small house recurs about every 1 to 1.5 s (53.5, 55, 56, 57.5, 59, 60.5) |

Documented, not verified by me (no audio): each object type is tied to one element of the track, so the scenery is a visual score. This is the commonly repeated description of the video. I have no primary source link for it and could not check it without audio, so treat it as unverified.

What the frames alone show: object recurrence is periodic, section changes are hidden behind a full-frame foreground wipe (44.5-49), and the repeat interval shortens from about 4 s to about 1.2 s after the wipe.

Build for Koo (this is the best fit for our viaduct train and is cheap in R3F because it is instancing):

13. **Scored viaduct.** For the inter-island train shot, side-window view, 8 to 12 s. Place instanced trackside objects at positions computed from the music grid: at train speed v and tempo T, one beat is `v * 60 / T` metres. Catenary poles on every beat (the kick), a signal light on every bar, a floating lantern or cloud puff on the snare, a small sky-rock on each bass note. Positions come from a beat list in a JSON file, so if the composer changes tempo we regenerate. Design rule: poles must cross the vertical centre of frame on the beat, so offset by the camera's lateral look angle.
14. **Pole-wipe cuts.** A near pole takes about 1 sample to cross (0.5 s in the reference at their speed; ours can be 3 to 4 frames). Cut from the train window to the next island behind a pole wipe. Three wipes, three islands, is a complete 6 s montage.
15. **Tunnel as section break.** A short viaduct tunnel or a cloud bank fills frame for 12 to 20 frames between Stanford and Korea; the music drops out under it (design rule); the exit reveals Namsan Tower and the tempo of recurring objects doubles.

## 6. Bruno Simon and WoraWork: what the two comparable X launches actually did

These are the closest prior art: explorable Three.js portfolios launched with a video on X in December 2025.

Bruno Simon (posted 2025-12-09; 607.7K views, 6.9K likes, 1K reposts, 2.3K bookmarks, 385 replies when inspected; 167.2 s; 1080p). Caption: "6 years of thinking I can make a better portfolio. 1 year of actually building it. My new portfolio is LIVE. Please, don't break anything!"

| Time | Content |
|---|---|
| 0.0-0.5 | Black frame, a small circle showing the island (an iris or loader) |
| 1.0 | Iris fully open on a saturated world |
| 1.5-6.0 | His name as large physical 3D letters on the ground, plus a title overlay |
| 7.5-9.5 | The car drives into the letters; they scatter in a burst |
| 10.0-21.0 | Continuous drive, same follow camera |
| 21.5-34.5 | Bowling lane: boost at 21, pins hit 27.0-28.5, an in-world screen shows "STRIKE" 30-35 |
| 35.5-45.0 | Drives to a building; an in-world panel opens at 42 |

No edit in the first 45 s. It is a screen recording of play.

WoraWork (posted 2025-12-05; 736.9K views when inspected; 74.9 s; 720p).

| Time | Content |
|---|---|
| 0.0-24.5 | One top-down gameplay take: house, pond, avatar walks, kicks a beach ball 8-22 |
| 25.0-26.5 | In-world parchment panel |
| 28.5-29.5 | Fade through black to an interior |
| 30.0-62.0 | Walks the room, opens three panels |
| 64.5-74.5 | The room and then the exterior recolour to an alternate palette |

No cinematic camera, no cards, no cuts except the fade.

Findings:

- Both got 600K to 740K views with zero cinematography. What carried them: the world is visible and saturated by 1.0 s, an avatar is moving by 2 s, and something physical reacts within 10 s (letters scatter at 7.5 s; ball kicked at 8 s). A highly liked reply exchange on WoraWork (320 likes on the answer) is about having made all assets by hand.
- Both captions are first person and state effort in one line. Neither video contains a CTA; the caption carries it.
- Neither has a transit shot, a scale change, a score-synced edit, or a reveal. This is the gap. A film that has those, over the same kind of world, has no direct competitor in this niche that I found.
- Bruno's name is geometry that gets hit. That is the one moment in his first 45 s where the title and the world interact (my reading, not a measured effect).

Build for Koo:

16. **World by frame 30.** Whatever the opening is, the saturated world must be on screen by 1.0 s. If the white portfolio page opens the film, the rip must start by frame 6 and show world colour through the tear by frame 15. A full second of white is a dead thumbnail and a dead autoplay.
17. **"Koo" as geometry.** Opening: "Koo" is printed on the white page; the rip starts through the counter of the first "o", and the two o's become two portholes onto two different islands for 10 to 15 frames before the page tears away. Closing: three islands seen from high above line up so that their silhouettes sit inside K, o, o, then the white page closes over them leaving the printed word. Needs a top-down layout test in the diorama view.
18. **Physical reaction inside 10 s.** At about 6 to 8 s, something gets hit: the jet's wake scatters a flock of paper scraps left over from the rip, or the train blows through the page fragments on the viaduct. It ties the 2D page to the 3D world as matter.
19. **Caption, not card.** Keep the film clean and put effort and link in the post text, in the pattern both used: one line of effort, one line "it is live", link in the first reply. This is consistent with the no-CTA rule in `film/README.md`.

## 7. Secondary-source notes (not watched; do not treat as shot analysis)

- Cluely launch on X: a third-party breakdown (https://animatiq.ai/launch-directory/cluely) reports 99 s, a 5 s hook, about 19 cuts per minute. Our three-block plan in idea 11 works out to roughly 30 cuts per minute overall (about 14 + 6 + 28 setups in 90 s), driven by the fast block. That is faster than the reported Cluely figure, so the medium block can afford longer takes.
- iAgent launch: maker's case study (https://ryanhofmann.com/work/iagent-launch-video) reports 22 s with the mark shown immediately. Supports opening on "Koo" rather than holding it back.
- fly.pieter.com: author's write-up (https://levels.io/fly-pieter-com-vibecoded-flight-simulator) attributes spread to posting raw progress repeatedly. Suggests the director should plan 3 to 4 short follow-up posts (the scored viaduct alone, the paper rip alone), each 60 s or less so they loop.
- "Panic Room" titles (https://www.artofthetitle.com/title/panic-room/): type built as objects in the city with correct light and shadow. Supports idea 17; if "Koo" appears in-world it must take the world's sun direction and cast a shadow on the island.
- "The Sandpit" (Sam O'Hare): reported as stills at about 4 fps with tilt-shift in post. A 2 s stepped-frame, shallow-focus shot of the Home village from the diorama camera would read as a miniature; use once, right after the rip, to state "this is a model world".

## 8. Sequence proposal built only from the above

| Time (90 s cut) | Shot | Source technique |
|---|---|---|
| 0.0-0.5 | White page, "Koo" in black | iAgent, Bruno |
| 0.5-2.5 | Rip through the o's, two islands visible, page tears off | ideas 16, 17 |
| 2.5-5.0 | Diorama view, stepped frames, shallow focus | Sandpit |
| 5.0-8.0 | Drop to roof height over Home, page scraps scattered by the jet | Giga 0-6, idea 18 |
| 8.0-30.0 | One take through Home by light zones, hub passed twice | Alley |
| 30.0-33.0 | Empty sky, jet small | Giga 6.5-12.5 |
| 33.0-45.0 | Stanford: golf ball follow, rowing lane line-ride | Alley 10.5, Giga conveyor |
| 45.0-55.0 | Scored viaduct, pole wipes, tunnel | Star Guitar |
| 55.0-62.0 | Seoul: subway car squeeze, station signage legible | Giga 43-45, Alley signage |
| 62.0-68.0 | Slow block: stargazing hill, empty stadium | Nike 27-41.5 |
| 68.0-72.0 | Four island seam shots | Nike seam |
| 72.0-84.0 | Fast block, 0.8 to 1.0 s cuts | Nike 42-56.5 |
| 84.0-87.0 | Camera takes the golf ball's arc to a macro stop | Alley 75-85.5 |
| 87.0-90.0 | White closes over; "Koo" | idea 12 |

## 9. Open items for the director

- Nothing here was checked against audio. Before locking ideas 13 to 15, someone with the track should confirm tempo and bar length.
- Ideas 9 and 17 depend on island silhouettes and landmark proportions I have not measured in `/play`.
- The 720p at 2 Mbps legibility test (section 1, decision 3) should be run on the signage shots first.
