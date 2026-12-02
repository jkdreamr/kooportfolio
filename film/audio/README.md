# Audio
- No audio files in this repo. Sources and mixes live outside it.
- `build_music.py`: cuts "Night Owl" onto the timeline grid and DJ-blends the house track in for Ksig (film bars 28 to 32): house fades in high-passed from bar 26, bass swap on bar 28, Night Owl's kick-and-bass section returns under it from bar 30, bass swap back on bar 31, house filtered out into the drop on bar 32 with three beat echoes. Inputs `nightowl.wav`, `ksig_src.wav` (48 kHz); output `music_full.wav`.
- Measured: kick onsets in the bed sit about 20 to 25 ms before the grid (onset detector, hop 5 ms). Delay the music by about 20 ms at the mix so hits land on the cut frame, then confirm against picture.
- Measured source structure is in `film/timeline.mjs`. A 4 bar RMS reading hides the quiet-top sections because bass dominates; use the band energies.
- Night Owl re-enters at film bar 32 with a 2 ms fade, not 30 ms: a longer fade removes the kick transient of the drop.

- Measured: house kick within 10 ms of Night Owl's grid on every beat of bars 28 to 31. Key estimate (chroma): both tracks centre on D/G, so the blend is in key.