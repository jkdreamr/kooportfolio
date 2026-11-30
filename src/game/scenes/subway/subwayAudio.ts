import { audio } from "../../core/audio/live";
import { useGame } from "../../core/store";

/**
 * The station's sounds, all synthesised (pattern: scenes/labAudio.ts):
 * a room tone on the ambience bus, the train's rumble, wheel clicks and
 * brakes, and the chimes, beeps and door air on the effects bus. Every node
 * goes through the engine's mixer (mute, levels, the room reverb).
 * Announcements are pre-rendered clips (MeloTTS, MIT; scripts/gen-subway-
 * voice.py) in public/audio/subway/, fetched on station entry and played
 * after a PA chime with the room ducked; the same words are always on the LED
 * boards and in a caption, and a clip that is missing or fails to decode is
 * just the chime. No browser text-to-speech.
 */
type Ctx = AudioContext;
let ctx: Ctx | null = null;
let sfx: GainNode | null = null;
let noise: AudioBuffer | null = null;
let tone: { src: AudioBufferSourceNode; hum: OscillatorNode[]; gain: GainNode; off: () => void } | null = null;
let crowdSrc: AudioBufferSourceNode | null = null;
let rumble: { src: AudioBufferSourceNode; filter: BiquadFilterNode; gain: GainNode; off: () => void } | null = null;

function live(): Ctx | null {
  if (useGame.getState().muted || !audio.ready() || !audio.ctx) return null;
  if (ctx !== audio.ctx) {
    ctx = audio.ctx;
    sfx = null;
    noise = null;
  }
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}
function out(c: Ctx) {
  if (!sfx) {
    sfx = c.createGain();
    sfx.gain.value = 0.55;
    audio.connect("sfx", sfx);
  }
  return sfx;
}
/** Two seconds of brown noise, shared by every noisy voice. */
function brown(c: Ctx) {
  if (noise) return noise;
  noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = noise.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    d[i] = last * 3.5;
  }
  return noise;
}
function note(c: Ctx, at: number, f: number, dur: number, vol: number, type: OscillatorType = "sine") {
  const o = c.createOscillator(),
    g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, at);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g);
  g.connect(out(c));
  o.start(at);
  o.stop(at + dur + 0.02);
  o.onended = () => {
    o.disconnect();
    g.disconnect();
  };
}
function burst(c: Ctx, at: number, dur: number, vol: number, from: number, to: number, type: BiquadFilterType = "bandpass") {
  const s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain();
  s.buffer = brown(c);
  f.type = type;
  f.frequency.setValueAtTime(from, at);
  f.frequency.exponentialRampToValueAtTime(to, at + dur);
  f.Q.value = 0.8;
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  s.connect(f);
  f.connect(g);
  g.connect(out(c));
  s.start(at, Math.random());
  s.stop(at + dur + 0.05);
  s.onended = () => {
    s.disconnect();
    f.disconnect();
    g.disconnect();
  };
}

export const subwaySound = {
  /** Gate reader: two rising tones. */
  beep() {
    const c = live();
    if (!c) return;
    const t = c.currentTime;
    note(c, t, 1318.5, 0.09, 0.22, "square");
    note(c, t + 0.1, 1760, 0.14, 0.2, "square");
  },
  /** Doors opening or closing: three notes down. */
  doorChime() {
    const c = live();
    if (!c) return;
    const t = c.currentTime;
    [1046.5, 880, 698.5].forEach((f, i) => note(c, t + i * 0.22, f, 0.5, 0.18));
  },
  /** The approach motif (original): E5 G5 A5 G5 C6. */
  approach() {
    const c = live();
    if (!c) return;
    const t = c.currentTime;
    [659.3, 784, 880, 784, 1046.5].forEach((f, i) => {
      note(c, t + i * 0.26, f, 0.6, 0.16);
      note(c, t + i * 0.26, f / 2, 0.5, 0.05, "triangle");
    });
  },
  /** Closing warning: a two-tone, four times. */
  closing() {
    const c = live();
    if (!c) return;
    const t = c.currentTime;
    for (let i = 0; i < 4; i++) {
      note(c, t + i * 0.3, 988, 0.13, 0.12, "square");
      note(c, t + i * 0.3 + 0.14, 784, 0.13, 0.12, "square");
    }
  },
  /** PA ding before a caption, when no voice speaks. */
  pa() {
    const c = live();
    if (!c) return;
    const t = c.currentTime;
    note(c, t, 784, 0.7, 0.16);
    note(c, t + 0.32, 659.3, 0.9, 0.16);
  },
  doorAir() {
    const c = live();
    if (c) burst(c, c.currentTime, 0.55, 0.22, 3000, 700);
  },
  brake() {
    const c = live();
    if (c) burst(c, c.currentTime, 1.4, 0.16, 5200, 2600, "highpass");
  },
  clunk() {
    const c = live();
    if (!c) return;
    const t = c.currentTime;
    note(c, t, 120, 0.16, 0.35, "triangle");
    burst(c, t, 0.18, 0.3, 900, 300, "lowpass");
    note(c, t + 0.25, 1568, 0.12, 0.1);
  },
  locker() {
    const c = live();
    if (!c) return;
    const t = c.currentTime;
    note(c, t, 420, 0.06, 0.2, "square");
    burst(c, t + 0.05, 0.25, 0.14, 1800, 600);
  },
  /** One rail joint under a bogie pair, louder with speed. */
  clack(speed: number) {
    const c = live();
    if (!c) return;
    const t = c.currentTime,
      v = Math.min(0.28, 0.05 + speed * 0.012);
    burst(c, t, 0.06, v, 1400, 400, "lowpass");
    burst(c, t + 0.09, 0.06, v * 0.8, 1300, 380, "lowpass");
  },
  /** The station's room tone (ventilation hum and a far rumble). */
  startTone() {
    const c = live();
    if (!c || tone) return;
    const src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      gain = c.createGain();
    src.buffer = brown(c);
    src.loop = true;
    f.type = "lowpass";
    f.frequency.value = 320;
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 2.5);
    src.connect(f);
    f.connect(gain);
    const hum = [100, 200].map((hz, i) => {
      const o = c.createOscillator(),
        g = c.createGain();
      o.frequency.value = hz;
      g.gain.value = i ? 0.05 : 0.09;
      o.connect(g);
      g.connect(gain);
      o.start();
      return o;
    });
    // A far-off murmur of the platform crowd, breathing slowly.
    const crowd = c.createBufferSource(),
      band = c.createBiquadFilter(),
      cg = c.createGain(),
      lfo = c.createOscillator(),
      depth = c.createGain();
    crowd.buffer = brown(c);
    crowd.loop = true;
    crowd.playbackRate.value = 1.9;
    band.type = "bandpass";
    band.frequency.value = 520;
    band.Q.value = 1.6;
    cg.gain.value = 0.16;
    lfo.frequency.value = 0.13;
    depth.gain.value = 0.07;
    lfo.connect(depth);
    depth.connect(cg.gain);
    crowd.connect(band);
    band.connect(cg);
    cg.connect(gain);
    crowd.start(c.currentTime, 0.7);
    lfo.start();
    hum.push(lfo);
    src.start();
    const off = audio.connect("ambience", gain);
    crowdSrc = crowd;
    tone = { src, hum, gain, off };
  },
  /** The train's rumble: `level` 0..1 (distance and speed). */
  rumble(level: number, speed: number) {
    const c = live();
    if (!c) {
      if (rumble && useGame.getState().muted) stopRumble();
      return;
    }
    if (!rumble) {
      if (level < 0.01) return;
      const src = c.createBufferSource(),
        filter = c.createBiquadFilter(),
        gain = c.createGain();
      src.buffer = brown(c);
      src.loop = true;
      filter.type = "lowpass";
      filter.Q.value = 1.4;
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      src.start();
      rumble = { src, filter, gain, off: audio.connect("sfx", gain) };
    }
    const t = c.currentTime;
    rumble.filter.frequency.setTargetAtTime(90 + speed * 22, t, 0.2);
    rumble.gain.gain.setTargetAtTime(Math.min(1, level) * 0.9, t, 0.25);
  },
  stop() {
    if (tone) {
      const { src, hum, gain, off } = tone;
      tone = null;
      try {
        src.stop();
        for (const o of hum) o.stop();
        crowdSrc?.stop();
      } catch {
        /* already stopped */
      }
      off();
      gain.disconnect();
    }
    stopRumble();
    stopVoice();
  },
};
function stopRumble() {
  if (!rumble) return;
  const { src, off, gain } = rumble;
  rumble = null;
  try {
    src.stop();
  } catch {
    /* already stopped */
  }
  off();
  gain.disconnect();
}

// --- Announcements (pre-rendered voice) -----------------------------------------
export type VoiceId = "approach" | "closing" | `bound-${string}` | `arrive-${string}`;
const VOICES: VoiceId[] = ["approach", "closing", "bound-plaza", "bound-pier", "bound-airport", "arrive-plaza", "arrive-pier", "arrive-airport"];
const clips = new Map<string, AudioBuffer>();
let fetching: Promise<unknown> | null = null;
let voice: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
/** Fetch and decode the clips once (on station entry, or the first announcement). */
export function loadVoices() {
  const c = audio.ctx;
  if (fetching || !c) return;
  fetching = Promise.all(
    VOICES.map((id) =>
      fetch(`/audio/subway/${id}.webm`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((data) => c.decodeAudioData(data))
        .then((buffer) => void clips.set(id, buffer))
        .catch(() => {}),
    ),
  );
}
/** PA chime, then the clip with ambience and music ducked under it.
 * Returns false (chime only) when the clip is not available. */
export function announce(id: VoiceId, delay = 0.85, chime = true) {
  loadVoices();
  const c = live();
  if (chime) subwaySound.pa();
  const buffer = clips.get(id);
  if (!c || !buffer) return false;
  stopVoice();
  const src = c.createBufferSource(),
    gain = c.createGain();
  src.buffer = buffer;
  gain.gain.value = 0.95;
  src.connect(gain);
  gain.connect(out(c));
  const at = c.currentTime + delay;
  src.start(at);
  audio.duck("ambience", -10, 0.15, buffer.duration + delay, 0.8);
  audio.duck("music", -14, 0.15, buffer.duration + delay, 0.8);
  src.onended = () => {
    src.disconnect();
    gain.disconnect();
    if (voice?.src === src) voice = null;
  };
  voice = { src, gain };
  return true;
}
export function stopVoice() {
  if (!voice) return;
  try {
    voice.src.stop();
  } catch {
    /* already stopped */
  }
  voice = null;
}
