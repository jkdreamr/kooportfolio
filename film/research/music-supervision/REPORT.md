# Music supervision and sound library

Branch `film/r-music-supervision`. All checks dated 2026-12-01.

## 0. What was actually inspected, and how

- Music: licence and metadata read from each track's own source page (Free Music Archive track pages, the ccMixter query API, the Incompetech catalogue JSON and licence page, the Audionautix licence page). 39 candidate MP3s were downloaded from those pages and measured with librosa 0.11 (tempo, beat grid, 4-bar loudness and spectral blocks).
- **No track, edit or sound effect was auditioned by ear.** This session has no audio playback. Every musical judgement below (groove, hook, mood) is inferred from genre tags, the publisher's own description and the measurements. The director must listen before locking anything. The three 100 second edits were cut on computed bar lines and are also unheard.
- SFX: 96 Freesound sound pages fetched one by one; each page's licence link was read and all 96 showed CC0 1.0. Chosen by title, length, download count and level, not by ear.
- Repo audio: read `scripts/gen-subway-voice.py`, `public/audio/LICENSES.md`, `src/game/core/audio/*`, `src/game/scenes/subway/subwayAudio.ts`; ran `ffprobe` on the eight subway clips and transcribed them with faster-whisper `small` (Korean) as a machine intelligibility check.
- No reference film or trailer footage was analysed in this workstream.
- Not reachable, so not used: Pixabay (HTTP 403), Musopen (403), Sonniss (403), Uppbeat (429), Freesound API (401, needs a key), YouTube Audio Library (needs a Google login). Jamendo, Bandcamp and Internet Archive netlabels were not mined in the time available. Nothing from these sources is in the shortlist or the kit.

## 1. Track shortlist (8)

Tempo is the librosa constant-tempo fit. "Dyn" is the loudest 4 s window minus the 10th percentile: a high value means the track has a real drop to cut picture to; a low value means it is a flat loop.

| # | Track | Artist | Licence | BPM | Length | Dyn | Source page |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Night Owl | Broke For Free | CC BY 3.0 | 129.0 | 3:14 | 10.1 dB | https://freemusicarchive.org/music/Broke_For_Free/Directionless_EP/Broke_For_Free_-_Directionless_EP_-_01_Night_Owl/ |
| 2 | Funkorama | Kevin MacLeod | CC BY 4.0 | 101.0 | 3:21 | 7.5 dB | https://incompetech.filmmusic.io/song/3788-funkorama/ |
| 3 | Can't Stop My Feet ! | Loyalty Freak Music | CC0 1.0 | 130.0 | 3:06 | 2.5 dB | https://freemusicarchive.org/music/Loyalty_Freak_Music/ROLLER_DISCO_DANCE_DANCE/Loyalty_Freak_Music_-_ROLLER_DISCO_DANCE_DANCE_-_04_Cant_Stop_My_Feet_/ |
| 4 | High School Snaps | Broke For Free | CC BY 3.0 | 117.5 | 4:31 | 8.1 dB | https://freemusicarchive.org/music/Broke_For_Free/Slam_Funk/Broke_For_Free_-_Slam_Funk_-_06_High_School_Snaps/ |
| 5 | Make Funk | HoliznaCC0 | CC0 1.0 | 99.4 | 2:43 | 0.9 dB | https://freemusicarchive.org/music/holiznacc0/bassic/make-funk/ |
| 6 | Sky Scrapers | HoliznaCC0 | CC0 1.0 | 172.3 | 2:18 | 5.1 dB | https://freemusicarchive.org/music/holiznacc0/city-slacker/sky-scrapers/ |
| 7 | C-Funk | Kevin MacLeod | CC BY 4.0 | 117.5 | 2:50 | 3.2 dB | https://incompetech.filmmusic.io/song/3469-c-funk/ |
| 8 | Urbana-Metronica (wooh-yeah mix) | spinningmerkaba (ccMixter user jlbrock44) | CC BY 3.0 | 99.4 | 3:27 | 3.0 dB | https://ccmixter.org/files/jlbrock44/33345 |

Licence URLs: CC BY 3.0 https://creativecommons.org/licenses/by/3.0/ , CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ , CC0 1.0 https://creativecommons.org/publicdomain/zero/1.0/

How each licence was verified:

- 1, 3, 4, 5, 6: the licence link in the FMA track page itself.
- 8: `license_url` returned by the ccMixter API for that upload.
- 2, 7: the Incompetech licence page generates the credit block "Licensed under Creative Commons: By Attribution 4.0". The two `filmmusic.io` URLs come from the Incompetech catalogue JSON and were not opened individually.

Required credit lines (paste into the video description and the film's end slate or CREDITS):

1. "Night Owl" by Broke For Free, CC BY 3.0, https://creativecommons.org/licenses/by/3.0/ (edited)
2. "Funkorama" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0. http://creativecommons.org/licenses/by/4.0/
3. None required. Courtesy: "Can't Stop My Feet !" by Loyalty Freak Music (CC0).
4. "High School Snaps" by Broke For Free, CC BY 3.0 (edited)
5. None required. Courtesy: "Make Funk" by HoliznaCC0 (CC0).
6. None required. Courtesy: "Sky Scrapers" by HoliznaCC0 (CC0).
7. "C-Funk" Kevin MacLeod (incompetech.com). Licensed under Creative Commons: By Attribution 4.0.
8. "Urbana-Metronica (wooh-yeah mix)" by spinningmerkaba, CC BY 3.0, https://ccmixter.org/files/jlbrock44/33345 (edited)

Why these, measured facts only:

1. Night Owl: the only candidate with a long quiet runway and a hard arrival. Bars 1 to 32 sit at about -26 to -20 dB with almost no energy above 4 kHz, then bar 33 (0:59.6) jumps about 6 dB and the top end switches on. Beat grid is steady (7 ms deviation). Buildable: the paper world stays muted for the cold open and the full kit lands on the first wide of the islands.
2. Funkorama: publisher describes it as guitar, bass, drum kit, organ, synth with a "nice grooving bass line". 101 BPM, a 4 bar pickup, a 6 dB breakdown at bars 45 to 52 (1:44.6 to 2:03.6) and a composed ending rather than a fade. Buildable: the breakdown is the portfolio reveal and the composed last hit is the closing "Koo".
3. Can't Stop My Feet !: CC0, 130 BPM, from an album titled ROLLER DISCO DANCE DANCE, steady grid. Flat loudness, so it gives energy but no drop. Buildable: zero-attribution fallback if any credit line is unwanted on the end slate.
4. High School Snaps: 117.5 BPM, 8 dB range, from the album Slam Funk. Buildable: alternate for a slower, swaggering cut with the basketball sequence as centrepiece.
5. Make Funk: CC0, 99 BPM, 2:43, completely flat loop (0.9 dB). Buildable: bed under the Home village section only, or as the muffled "party through a wall" source (low-pass at 300 Hz) instead of a stock recording.
6. Sky Scrapers: CC0, 172 BPM, little sub-bass (33 percent of energy below 150 Hz, the lowest in the set). Buildable: the only DnB-tempo option; use for a 15 second Seoul subway and flight burst if the director wants a tempo change at the Korea island.
7. C-Funk: publisher describes bongos, guitar, bari sax, tenor sax, trumpet, "reminiscent of a certain genre of film from the 70's". Highest percussive share measured (0.58). Buildable: horn stabs as hit points for the three island title cards.
8. Urbana-Metronica (wooh-yeah mix): the ccMixter pick, 99 BPM. Loosest grid in the set (6.7 percent beat variation) so cutting on bars is harder. It is a remix: its sample sources were not traced. Buildable: only use after checking the "samples from" list on its ccMixter page; otherwise drop it.

Rejected during the search:

- Broke For Free "Something EP" tracks and CODESCORN "craniotomy" tracks: CC BY-NC on their FMA pages.
- ccMixter "Metronica Contradictory Mix" (CSoul): CC BY-NC 3.0.
- Tours "Enthusiast" (CC BY 3.0): legal, but percussive share 0.09, reads as ambient build, off brief.
- Komiku "Helice Awesome Dance Adventure" (CC0): legal, but the usable cues are 32 to 96 seconds and chiptune leaning; kept as a possible arcade-cabinet source cue only.
- Audionautix: licence is clear (CC BY 4.0 for all tracks by Jason Shaw) but no track was pulled; a second pass could start there.

Content ID: not verified for any track. CC BY and CC0 permit the use, but Kevin MacLeod and Broke For Free catalogues are widely distributed and automated claims are possible. Buildable check: upload the final mix as an unlisted YouTube video 48 hours before release and read the Checks result; keep the CC0 edit (track 3) rendered as a drop-in replacement.

## 2. Top 3 analysis and 100 second edits

Method: `librosa.beat.beat_track` (tightness 200), least-squares constant-tempo fit, downbeat phase chosen by low-band onset energy, then RMS, sub-150 Hz and over-4 kHz energy per 4 bar block. Cuts are on computed bar lines with 30 ms crossfades and a 2 s end fade. Bar-line phase is an estimate: Night Owl and Can't Stop My Feet had ambiguous phase scores, so if a cut sounds a beat early or late, slide every cut point by one beat (0.465 s at 129 BPM).

### 2.1 Night Owl, 129.0 BPM, bar = 1.861 s (recommended)

Source sections: 0:00 to 0:29.8 sub-bass intro; 0:29.8 to 0:59.6 build, hats enter; 0:59.6 to 1:59.1 full section; 1:59.1 to 2:28.9 darker section (top end down 8 dB); 2:28.9 to 2:51.2 full section returns; 3:06.1 tail.

| Film time | Source in to out | Bars | Role | Picture |
| --- | --- | --- | --- | --- |
| 0:00.0 to 0:14.9 | 0:00.00 to 0:14.92 | 1 to 8 | sub-bass intro | "Koo" on paper, paper rip at about 0:07.4 (bar 5), fall through the tear |
| 0:14.9 to 0:44.7 | 0:29.80 to 0:59.57 | 17 to 32 | build | Home village: footsteps, door, kitchen, cat; one shot per 2 bars (3.72 s) |
| 0:44.7 to 1:14.5 | 0:59.57 to 1:29.34 | 33 to 48 | drop A | jet takeoff on the downbeat at 0:44.7, Stanford: basketball, rowing, gym; one shot per bar (1.86 s) |
| 1:14.5 to 1:36.8 | 2:28.87 to 2:51.19 | 81 to 92 | drop B | Korea: subway doors on 1:14.5, Seoul, arcade, Go, crowd; cuts every 2 beats (0.93 s) in the last 4 bars |
| 1:36.8 to 1:41.5 | 3:06.07 to 3:10.80 | 101 to end | tail | music cuts out on 1:36.8: reveal line, then "Koo" |

### 2.2 Funkorama, 101.0 BPM, bar = 2.376 s

| Film time | Source in to out | Bars | Role | Picture |
| --- | --- | --- | --- | --- |
| 0:00.0 to 0:09.6 | 0:00.00 to 0:09.56 | 1 to 4 | pickup | "Koo", paper rip lands on 0:09.6 with the band |
| 0:09.6 to 0:47.6 | 0:09.56 to 0:47.58 | 5 to 20 | main A | Home then Stanford, one shot per bar (2.38 s) |
| 0:47.6 to 0:57.1 | 1:54.12 to 2:03.62 | 49 to 52 | breakdown | train interior, slow push, subway announcement audible here |
| 0:57.1 to 1:16.1 | 2:03.62 to 2:22.63 | 53 to 60 | main B | Korea |
| 1:16.1 to 1:36.9 | 3:00.65 to 3:21.46 | 77 to end | final section and composed ending | montage, reveal, last hit on "Koo" |

Runs 96.9 s. To reach 100 s hold 3 s of ambience (birds from `public/audio/birds.mp3`) before the first note.

### 2.3 Can't Stop My Feet !, 130.0 BPM, bar = 1.846 s (CC0 fallback)

| Film time | Source in to out | Bars | Role |
| --- | --- | --- | --- |
| 0:00.0 to 0:45.3 | 0:00.00 to 0:45.27 | 1 to 24 | intro (brightens at bar 9, 0:15.7) and main A |
| 0:45.3 to 1:00.0 | 1:51.73 to 2:06.50 | 61 to 68 | breakdown (top end drops) |
| 1:00.0 to 1:29.6 | 2:06.50 to 2:36.04 | 69 to 84 | main B |
| 1:29.6 to 1:41.5 | 2:50.81 to 3:02.73 | 93 to end | outro, 8.5 dB quieter |

Same picture plan as 2.1 with the paper rip on bar 9 (0:15.7) and the reveal over the outro.

## 3. CC0 SFX kit

One zip, 96 files, 31.7 MB, with its own copy of `LICENSES.md`. Full per-file table (title, author, source page, length, peak level): `LICENSES.md` in this folder.

Limits: files are Freesound's HQ MP3 previews, because original WAV downloads need a Freesound login. Good enough for an animatic and for layered effects; for exposed sounds (the opening paper rip, the needle drop) log in and pull the original from the page in the table. Nothing was auditioned.

| Folder | Count | Contents |
| --- | --- | --- |
| paper | 13 | 7 single tears (short, fast, slow, long), page rips, rustle, crumple, intense flap, cardboard rip, fabric rip |
| footsteps | 7 | wood x2, indoor floor, stone boot, stone sneaker, grass x2 |
| wind | 6 | soft, tonal, high altitude, gust, strong, gentle loop |
| jet | 6 | flyby, small jet flyover, engine startup, pass-by whoosh, propeller plane, cabin ambience |
| train | 6 | passing, track joints loop, wheels clacking, 2 horns, commuter pass |
| subway | 8 | 2 arrivals, 2 door chimes, doors closing interior, riding interior, Seoul street, Namdaemun market |
| basketball | 8 | 2 dribbles, outdoor shot, rim, hoop pipe hit, 2 net swishes, sneaker squeaks |
| rowing | 4 | paddles on calm water, oars rowing, oar splash, oarsmanship |
| gym | 4 | plates drop, weight rerack, barbell drop, plates handling |
| kitchen | 5 | 2 sizzles, 2 chopping, wok fried rice |
| go | 1 | Go stones |
| arcade | 6 | 5 blips and coins, arcade room ambience |
| crowd | 4 | bar crowd, busy room, muffled music through wall, murmur |
| vinyl | 4 | 2 needle drops, crackle, dust |
| whoosh | 9 | jacket cloth, clothing drag, 2 rope swings, swishes, flag, fabric flapping, reversed breath, wing flap |
| camera | 3 | 2 shutters, vintage flash shutter |
| tape | 2 | rewind, spinback |

Gaps: only one Go stone recording; the two door chimes are Toronto and New York, not Seoul. Birds, crickets, water and rain are not duplicated: use the repo's own CC0 files in `public/audio/` (sources in `public/audio/LICENSES.md`).

Buildable uses:

- Opening rip: layer `paper/paper_tear_slow` (2 s, the body), `paper/paper_tear_fast` on the last 300 ms (the snap) and `paper/fabric_rip` pitched down an octave underneath for weight, then cut to silence for 6 frames before the first music hit.
- Transitions between islands: `whoosh/flag_waving` and `whoosh/rope_swing` instead of synth risers, each ending on a downbeat from section 2.
- Reveal: `tape/spinback` under the last bar, then `vinyl/dust` alone under the portfolio line, then `camera/shutter` on the final "Koo".
- Korea: for the door chime use the site's own synthesized chime (below) rather than the Toronto or NYC recordings, which a Seoul viewer would hear as wrong.

## 4. Audio already in the repo

### 4.1 Field recordings, `public/audio/`

`birds.mp3`, `crickets.mp3`, `water.mp3`, `rain.mp3`: CC0 1.0 from OpenGameArt, mono, normalised, per `public/audio/LICENSES.md`. Buildable: birds under the Home village shots, crickets under any night shot, water under rowing.

### 4.2 Subway announcements, `public/audio/subway/*.webm`

Rendered offline by `scripts/gen-subway-voice.py` with MeloTTS (MIT), Korean first then English, Opus in WebM. Synthetic voice owned by the site, so no third-party rights. Korean end time is from the faster-whisper segment timings.

| Clip | Length | Korean ends | Korean | English in the clip |
| --- | --- | --- | --- | --- |
| approach | 10.7 s | 7.0 s | 열차가 들어오고 있습니다. 안전선 밖으로 한 걸음 물러서 주시기 바랍니다. | A train is now arriving. Please stand behind the yellow line. |
| closing | 3.3 s | 2.0 s | 출입문 닫습니다. | The doors are closing. |
| bound-plaza | 10.9 s | 7.2 s | 이 열차는 광장행 열차입니다. 오늘도 5호선을 이용해 주셔서 감사합니다. | This train is bound for Plaza. Thank you for riding Line 5. |
| bound-pier | 11.6 s | 7.6 s | 이 열차는 한강나루행 열차입니다. 오늘도 5호선을 이용해 주셔서 감사합니다. | This train is bound for Hangang Pier. Thank you for riding Line 5. |
| bound-airport | 11.0 s | 7.2 s | 이 열차는 공항행 열차입니다. 오늘도 5호선을 이용해 주셔서 감사합니다. | This train is bound for Airport. Thank you for riding Line 5. |
| arrive-plaza | 8.4 s | 5.7 s | 이번 역은 광장역입니다. 내리실 문은 오른쪽입니다. | This stop is Plaza. The doors are on your right. |
| arrive-pier | 9.0 s | 6.2 s | 이번 역은 한강나루역입니다. 내리실 문은 오른쪽입니다. | This stop is Hangang Pier. The doors are on your right. |
| arrive-airport | 16.8 s | 10.8 s | 이번 역은 종착역인 공항역입니다. 내리실 문은 오른쪽입니다. 두고 내리는 물건이 없는지 확인하시기 바랍니다. | This stop is Airport, the last stop. The doors are on your right. Please take all your belongings. |

Literal translations where the bundled English differs:

- 안전선 밖으로 한 걸음 물러서 주시기 바랍니다: "Please step back one pace outside the safety line." The English clip says "yellow line".
- 오늘도 5호선을 이용해 주셔서 감사합니다: "Thank you for using Line 5 again today."
- 두고 내리는 물건이 없는지 확인하시기 바랍니다: "Please check that you are not leaving anything behind."

Is the Korean natural and correct? Assessment by me as a language model reading the script, not by a native speaker and not checked against a Seoul Metro recording:

- Grammar, spelling, spacing and honorific register (합니다체 with 주시기 바랍니다) are correct in all eight lines.
- The phrasing follows real Seoul subway conventions: "이번 역은 ...역입니다. 내리실 문은 오른쪽입니다", "이 열차는 ...행 열차입니다", "출입문 닫습니다" (the particle is dropped in the real announcement too), and the terminal reminder about belongings.
- Small departures from the real thing, none of them errors: real trains usually say the station name twice ("이번 역은 광장, 광장역입니다"); the terminal line more often reads "이 열차의 마지막 역인" and "다시 한번 확인하시기 바랍니다"; the thank-you is normally generic rather than naming the line number.
- "안전선 밖으로" is the traditional platform wording and will sound right to Korean listeners, though it has long been criticised as illogical (some prefer 안쪽으로).
- Station names 광장, 한강나루, 공항 are plausible. 한강나루 is invented but reads like a real name (compare 잠실나루).

Pronunciation risk in the rendered audio (machine check only): faster-whisper heard 종착역인 as "종차격인", 광장행 as "광장인", 한강나루행 as "한강나루엔", and 5호선 as "오후선" in two of three clips. The first is normal liaison. The others suggest the TTS swallows the ㅎ in 행 and 호, so the destination word is the least clear part of each clip. A Korean speaker should listen to `bound-*.webm` before one is featured.

Buildable: use `closing.webm` 0.0 to 2.0 s ("출입문 닫습니다") as the only spoken line in the film, on the bar before the Korea section (film 1:12.6 in edit 2.1). It is the clearest clip, two seconds, instantly Seoul, and avoids the weak 행 syllable. Do not use the English halves.

### 4.3 WebAudio synthesis, `src/game/core/audio/` and `src/game/scenes/subway/subwayAudio.ts`

Everything here is generated in code, so it is original to the site and free of licence questions.

- `palette.ts` voices: tear, flight, land, door, score, perfect, miss, win, lose, swish, rim, bounce, stone, capture, paper, oar, kick, whistle, cheer, flutter, purr, quack, splash, rustle, chirp, shot, step, tap, chime, strum, whoosh.
- `cues.ts` event names on top of those: ui-open, ui-close, ui-hover, ui-select, ui-confirm, ui-back, ui-toggle, ui-error, toast, tear, flight, land, travel-depart, travel-arrive, fountain, flutter, purr, quack, splash, rustle, chirp, crowd-hush, groan.
- `music.ts`: a crossfading per-world music player that is switched off (`MUSIC_ENABLED = false`, no tracks configured). The site ships with no music, so the film's track is the world's first.
- `subwayAudio.ts`: synthesized room tone, train rumble, wheel clicks, brakes, chimes, beeps and door air; only the announcements are files.

Buildable: record the site's own `tear`, `swish`, `rim`, `bounce`, `stone`, `oar` and subway chime from the running app (browser tab capture) and place them on top of the kit recordings at about -12 dB. The recordings give realism, the synth layer keeps the film sounding like the actual site, and the synth `tear` (rising filtered noise with a chopped envelope) doubles as a riser into the real paper rip.

## 5. Attachments

SFX kit:
- https://app.devin.ai/attachments/9e4de3cf-f015-42e9-83c1-3ddfc45a57c1/koo-film-sfx-kit-cc0.zip

100 second edits:
- https://app.devin.ai/attachments/6f36cf79-6f07-4b1c-ae42-b375ba98c65f/NightOwl_100s_edit.mp3
- https://app.devin.ai/attachments/9d7a2f01-fdd7-4456-b08e-b4eddd78a25c/Funkorama_100s_edit.mp3
- https://app.devin.ai/attachments/15a61321-c5e7-428b-9cc7-932d14c28aa6/CantStopMyFeet_100s_edit.mp3

Full tracks as downloaded:
- https://app.devin.ai/attachments/f3633ef4-8eea-42fc-bd61-f9b930a7734f/Broke_For_Free_Night_Owl.mp3
- https://app.devin.ai/attachments/e9dcf986-a255-4014-9327-e0aef4c914e4/Kevin_MacLeod__Funkorama.mp3
- https://app.devin.ai/attachments/fbd0df0c-8717-4471-9cbf-e8639e175e36/Loyalty_Freak_Music_Can_t_Stop_My_Feet.mp3
- https://app.devin.ai/attachments/f5feccc0-0652-4837-8eae-b3b32e84c4ff/Broke_For_Free_High_School_Snaps.mp3
- https://app.devin.ai/attachments/65a8375e-bd6e-428f-b32c-4cb5bd55a055/HoliznaCC0_Make_Funk.mp3
- https://app.devin.ai/attachments/2bbe999e-8adc-48e7-aff2-cefe581b3ed2/HoliznaCC0_Sky_Scrapers.mp3
- https://app.devin.ai/attachments/34cf15b3-d5f1-4d17-909d-b3b1ad247244/Kevin_MacLeod__C-Funk.mp3
- https://app.devin.ai/attachments/b90467d8-c681-4330-a089-2d93d7f37b04/spinningmerkaba__Urbana_Metronica_wooh_yeah_mix.mp3
