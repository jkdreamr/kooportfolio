# Audio
- No audio files in this repo. Sources and mixes live outside it.
- `build_music.py`: cuts "Night Owl" (Broke For Free, CC BY 3.0) onto the timeline grid from `nightowl.wav` (48 kHz). Film bars 28 to 32 are left silent for the Ksig house track.
- Measured: kick onsets in the bed sit about 20 to 25 ms before the grid (onset detector, hop 5 ms). Delay the music by about 20 ms at the mix so hits land on the cut frame, then confirm against picture.
- Measured source structure is in `film/timeline.mjs`. A 4 bar RMS reading hides the quiet-top sections because bass dominates; use the band energies.
- `build_ksig.py`: 4 bars of the house track, stretched to 129.008 BPM and phase-locked to Night Owl's kick (measured within 10 ms on all 16 beats); first two bars low-passed (outside the house), opening on the beat before the door. `mix_music.py` joins both into `music_full.wav`.
- Night Owl re-enters at film bar 32 with a 2 ms fade, not 30 ms: a longer fade removes the kick transient of the drop.
