/**
 * The Kappa Sigma house's party loop: an original four-on-the-floor beat
 * synthesised note by note on the shared audio context (no samples, no
 * files, nothing quoted). Kick on every beat, claps on two and four, an
 * off-beat hat, an off-beat bass line and short synth stabs over a
 * four-chord turn written here. It plays on the music bus, so the music
 * slider, mute, dialogue ducking and the mini-game hush all apply; it fades
 * in on entry, out on exit, and steps aside while the record cabinet's
 * tune plays.
 * Loaded lazily by the house interior.
 */
import { audioContext, connectBus } from "../core/audio/live";
import { tunePlaying } from "./life/tunes";
import { KAPPA_YOUTUBE_PLAYLIST } from "../../content/kappaMusic";

export const PARTY = {
  bpm: 122,
  /** Output level into the music bus (bus 0.5, then the slider). */
  level: 0.1,
  fadeIn: 2,
  fadeOut: 1.2,
  /** Roots (MIDI) of the four-bar turn: A minor, F, C, G. */
  roots: [45, 41, 48, 43],
  /** Each bar's stab chord, as semitones over its root. */
  chords: [
    [12, 15, 19],
    [12, 16, 19],
    [12, 16, 19],
    [12, 16, 19],
  ],
} as const;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

type Party = { out: GainNode; timer: ReturnType<typeof setInterval>; off: () => void; ctx: AudioContext };
let party: Party | null = null;
let wanted = false,
  waiting = false;
let noise: AudioBuffer | null = null;

function noiseBuffer(ctx: AudioContext) {
  if (noise && noise.sampleRate === ctx.sampleRate) return noise;
  noise = ctx.createBuffer(1, Math.round(ctx.sampleRate * 0.3), ctx.sampleRate);
  const data = noise.getChannelData(0);
  // A fixed LCG: the same hiss every time (and in tests).
  let s = 12345;
  for (let i = 0; i < data.length; i++) {
    s = (s * 1103515245 + 12345) >>> 0;
    data[i] = (s / 4294967296) * 2 - 1;
  }
  return noise;
}

function envelope(ctx: AudioContext, t: number, peak: number, attack: number, decay: number) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function release(nodes: AudioNode[], source: AudioScheduledSourceNode) {
  source.onended = () => {
    for (const n of nodes) n.disconnect();
  };
}

function kick(ctx: AudioContext, out: AudioNode, t: number) {
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(150, t);
  osc.frequency.exponentialRampToValueAtTime(44, t + 0.12);
  const g = envelope(ctx, t, 1, 0.004, 0.32);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + 0.36);
  release([osc, g], osc);
}

function hiss(ctx: AudioContext, out: AudioNode, t: number, type: BiquadFilterType, f: number, peak: number, decay: number) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = f;
  filter.Q.value = type === "bandpass" ? 1.2 : 0.7;
  const g = envelope(ctx, t, peak, 0.002, decay);
  src.connect(filter).connect(g).connect(out);
  src.start(t);
  src.stop(t + decay + 0.02);
  release([src, filter, g], src);
}

function clap(ctx: AudioContext, out: AudioNode, t: number) {
  // Three quick slaps and a tail: a hand clap, not a snare.
  for (const [dt, peak, decay] of [[0, 0.35, 0.03], [0.011, 0.3, 0.03], [0.022, 0.45, 0.16]] as const)
    hiss(ctx, out, t + dt, "bandpass", 1300, peak, decay);
}

function tone(ctx: AudioContext, out: AudioNode, wave: OscillatorType, f: number, t: number, dur: number, peak: number, cutoff: number) {
  const osc = ctx.createOscillator();
  osc.type = wave;
  osc.frequency.value = f;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(cutoff * 2.2, t);
  filter.frequency.exponentialRampToValueAtTime(cutoff, t + dur);
  const g = envelope(ctx, t, peak, 0.006, dur);
  osc.connect(filter).connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.03);
  release([osc, filter, g], osc);
}

/** Schedules one bar (four beats) of bar `n` of the loop at time `t`. */
export function bar(ctx: AudioContext, out: AudioNode, t: number, n: number) {
  const beat = 60 / PARTY.bpm;
  const i = n % PARTY.roots.length;
  const root = PARTY.roots[i];
  for (let b = 0; b < 4; b++) {
    const at = t + b * beat,
      off = at + beat / 2;
    kick(ctx, out, at);
    if (b % 2 === 1) clap(ctx, out, at);
    hiss(ctx, out, off, "highpass", 7000, 0.16, 0.07);
    // Off-beat bass, an octave jump on the last of the bar.
    tone(ctx, out, "sawtooth", hz(root + (b === 3 ? 12 : 0)), off, beat * 0.42, 0.32, 420);
  }
  // Stabs on the "and" of one and of three, a pickup into the next bar.
  for (const at of [0.5, 2.5, 3.75])
    for (const note of PARTY.chords[i])
      tone(ctx, out, "square", hz(root + note), t + at * beat, beat * 0.3, 0.07, 2600);
}

function begin(ctx: AudioContext) {
  const out = ctx.createGain();
  out.gain.value = 0;
  const off = connectBus("music", out);
  const barLength = (4 * 60) / PARTY.bpm;
  let next = ctx.currentTime + 0.1,
    n = 0,
    level = -1;
  const schedule = () => {
    // The record cabinet's tune has the room while it turns.
    const target = tunePlaying() ? 0 : PARTY.level;
    if (target !== level) {
      level = target;
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(target, ctx.currentTime, (target ? PARTY.fadeIn : PARTY.fadeOut) / 3);
    }
    while (next < ctx.currentTime + 0.5) {
      bar(ctx, out, next, n++);
      next += barLength;
    }
  };
  schedule();
  party = { out, off: off ?? (() => {}), ctx, timer: setInterval(schedule, 120) };
}

/** Starts the loop (fading in), once the audio context exists. */
export function startParty() {
  wanted = true;
  if (party) return;
  const ctx = audioContext();
  if (ctx) {
    try {
      begin(ctx);
    } catch {
      /* No audio: the house is quiet. */
    }
    return;
  }
  // No gesture yet: start on the first one.
  if (waiting) return;
  waiting = true;
  const wait = setInterval(() => {
    if (wanted && !audioContext()) return;
    clearInterval(wait);
    waiting = false;
    if (wanted) startParty();
  }, 250);
}

/** Fades the loop out and lets it go. */
export function stopParty() {
  wanted = false;
  const p = party;
  if (!p) return;
  party = null;
  clearInterval(p.timer);
  try {
    p.out.gain.cancelScheduledValues(p.ctx.currentTime);
    p.out.gain.setTargetAtTime(0, p.ctx.currentTime, PARTY.fadeOut / 3);
  } catch {
    /* Context closed. */
  }
  setTimeout(() => {
    try {
      p.off();
      p.out.disconnect();
    } catch {
      /* Already gone. */
    }
  }, PARTY.fadeOut * 1000 + 600);
}

export const partyPlaying = () => party !== null;

/* ---------------------------------------- the house's background player */
/*
 * On entry the owner's YouTube playlist starts by itself (official IFrame
 * Player API) and keeps playing the whole time you are in the house. A small
 * chip bottom-left shows it; collapsing only shrinks the wrapper (the iframe
 * stays mounted, never display:none) so the music keeps going. If the browser
 * blocks autoplay, the chip shows a "Play party music" button for one tap.
 * Leaving the house removes it. While it is on, the game's music is held down.
 */
type YTPlayer = { playVideo(): void; getPlayerState(): number; destroy(): void };
type YTApi = { Player: new (el: HTMLElement, o: Record<string, unknown>) => YTPlayer };
let api: Promise<YTApi> | null = null;
let dock: HTMLElement | null = null;
let controller: YTPlayer | null = null;
let reveal: (() => void) | null = null;

const hold = (on: boolean) =>
  window.dispatchEvent(new CustomEvent("stage-audio-hold", { detail: { source: "kappa-party", on } }));

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]>, style = "") =>
  Object.assign(document.createElement(tag), props, style ? { style } : {}) as HTMLElementTagNameMap[K];

function youtubeApi() {
  api ??= new Promise<YTApi>((resolve) => {
    const w = window as unknown as { YT?: YTApi; onYouTubeIframeAPIReady?: () => void };
    if (w.YT?.Player) return resolve(w.YT);
    w.onYouTubeIframeAPIReady = () => resolve(w.YT as YTApi);
    document.head.append(el("script", { src: "https://www.youtube.com/iframe_api", async: true }));
  });
  return api;
}

/** The record cabinet: just shows the background player (no second one). */
export function partyEmbed(cabinet: { on: boolean; dirty: boolean }) {
  if (!cabinet.on) return;
  reveal?.();
  cabinet.on = false;
  cabinet.dirty = true;
}

export function partyAuto(on: boolean) {
  if (!on) {
    try {
      controller?.destroy();
    } catch {
      /* Already gone. */
    }
    controller = null;
    reveal = null;
    dock?.remove();
    if (dock) hold(false);
    dock = null;
    return;
  }
  if (dock) return;
  const mine = (dock = el("aside", { className: "game-modal kappa-party" }, "position:fixed;z-index:55;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));box-sizing:border-box;padding:6px;display:grid;gap:4px;font:600 13px var(--font-ui,system-ui,sans-serif)"));
  dock.setAttribute("aria-label", "Kappa Sigma party music");
  // Only events aimed at the widget are its own; WASD elsewhere still walks.
  for (const type of ["pointerdown", "keydown", "wheel"]) dock.addEventListener(type, (e) => e.stopPropagation());
  // Collapsed: 1px wrapper, clipped, iframe still mounted and playing.
  const player = el("div", {}, "overflow:hidden;border-radius:10px;width:1px;height:1px;opacity:0.01");
  const mount = el("div", {});
  player.append(mount);
  const row = el("div", {}, "display:flex;gap:6px;align-items:center;justify-content:flex-end");
  const playBtn = el("button", { type: "button", textContent: "▶ Play party music", hidden: true }, "min-height:36px;padding:0 10px;border-radius:8px;border:1px solid var(--glass-accent-border,#8ba275);background:var(--glass-accent,#4c6d42);color:var(--glass-accent-ink,#fff8e1);font:inherit;cursor:pointer");
  const toggle = el("button", { type: "button", textContent: "♪ Party music" }, "min-height:36px;padding:0 10px;border-radius:8px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer");
  let open = false;
  const show = (v: boolean) => {
    open = v;
    player.style.cssText = v
      ? "overflow:hidden;border-radius:10px;width:min(300px,calc(100vw - 36px));height:170px"
      : "overflow:hidden;border-radius:10px;width:1px;height:1px;opacity:0.01";
    toggle.textContent = v ? "Hide player" : "♪ Party music";
  };
  toggle.onclick = () => show(!open);
  reveal = () => show(true);
  row.append(playBtn, toggle);
  dock.append(player, row);
  (document.querySelector(".game-shell") ?? document.body).append(dock);
  hold(true);
  void youtubeApi().then((yt) => {
    if (dock !== mine) return;
    const p: YTPlayer = new yt.Player(mount, {
      host: "https://www.youtube-nocookie.com",
      width: "100%",
      height: "100%",
      playerVars: { listType: "playlist", list: KAPPA_YOUTUBE_PLAYLIST, autoplay: 1, playsinline: 1, loop: 1 },
      events: {
        onReady: (e: { target: YTPlayer }) => {
          if (dock !== mine) return;
          e.target.playVideo();
          setTimeout(() => {
            // Playing (1) or buffering (3) means autoplay worked.
            if (dock !== mine) return;
            const state = p.getPlayerState();
            if (state !== 1 && state !== 3) playBtn.hidden = false;
          }, 2000);
        },
        onStateChange: (e: { data: number }) => {
          if (e.data === 1) playBtn.hidden = true;
        },
      },
    });
    controller = p;
    playBtn.onclick = () => {
      p.playVideo();
      playBtn.hidden = true;
    };
    player.querySelector("iframe")?.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture");
  });
}
