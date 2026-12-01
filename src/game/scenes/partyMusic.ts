/**
 * The Kappa Sigma house's party loop: an original four-on-the-floor beat
 * synthesised note by note on the shared audio context (no samples, no
 * files, nothing quoted). Kick on every beat, claps on two and four, an
 * off-beat hat, an off-beat bass line and short synth stabs over a
 * four-chord turn written here. It plays on the music bus, so the music
 * slider, mute, dialogue ducking and the mini-game hush all apply; it fades
 * in on entry, out on exit, and steps aside while the record cabinet's
 * Spotify panel is open (below).
 * Loaded lazily by the house interior.
 */
import { audioContext, connectBus } from "../core/audio/live";
import { tunePlaying } from "./life/tunes";
import { KAPPA_MUSIC } from "../../content/kappaMusic";
import { spotifyLinks } from "../../content/spotify";
import { useGame } from "../core/store";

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

/* ------------------------------------------------ the party music panel */
/*
 * Spotify's official embedded player (content/kappaMusic), opened from the
 * record cabinet (rooms/kappa). Nothing is downloaded or autoplayed: the
 * visitor presses play inside Spotify's player. While the panel is open the
 * game's music, this loop included, is held down (as the Listen panel holds
 * it) and comes back when it closes. Plain DOM, in this lazy chunk.
 */
let panel: HTMLElement | null = null;
/** The cabinet's run (RoomLife): its record stops when the panel closes. */
let closed: { on: boolean; dirty: boolean } | null = null;
let unwatch: (() => void) | null = null;

const hold = (on: boolean) =>
  window.dispatchEvent(new CustomEvent("stage-audio-hold", { detail: { source: "kappa-party", on } }));

function escape(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  event.preventDefault();
  event.stopImmediatePropagation();
  close();
}

function close() {
  if (!panel) return;
  panel.remove();
  panel = null;
  hold(false);
  window.removeEventListener("keydown", escape, true);
  unwatch?.();
  unwatch = null;
  if (closed) {
    closed.on = false;
    closed.dirty = true;
  }
  closed = null;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]>, style = "") =>
  Object.assign(document.createElement(tag), props, style ? { style } : {}) as HTMLElementTagNameMap[K];

/** Opens the panel while the cabinet's record is on, closes it when off. */
export function partyEmbed(cabinet: { on: boolean; dirty: boolean }, focus = true) {
  if (!cabinet.on) {
    closed = null;
    close();
    return;
  }
  if (panel) return;
  if (dock) {
    // The house's background player is already on: the cabinet just shows it.
    (dock.firstElementChild as HTMLElement).style.height = "80px";
    (dock.lastElementChild as HTMLElement).textContent = "Hide player";
    controller?.play();
    cabinet.on = false;
    cabinet.dirty = true;
    return;
  }
  closed = cabinet;
  const links = spotifyLinks(KAPPA_MUSIC),
    title = KAPPA_MUSIC.kind === "playlist" ? "Party playlist" : "Party music";
  panel = el(
    "section",
    { className: "game-modal kappa-party" },
    "position:fixed;z-index:60;left:50%;bottom:max(24px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(380px,calc(100vw - 32px));box-sizing:border-box;padding:12px;display:grid;gap:10px;font:600 14px var(--font-ui,system-ui,sans-serif)",
  );
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", `Kappa Sigma ${title.toLowerCase()}`);
  // Clicks and keys here are the panel's, not a walk or a game key.
  for (const type of ["pointerdown", "keydown", "wheel"]) panel.addEventListener(type, (e) => e.stopPropagation());
  const head = el("div", {}, "display:flex;align-items:center;justify-content:space-between;gap:8px");
  head.append(el("strong", { textContent: title }));
  const shut = el("button", { type: "button", textContent: "Close", onclick: close }, "min-height:44px;min-width:44px;padding:0 12px;border-radius:8px;border:1px solid var(--glass-accent-border,#8ba275);background:var(--glass-accent,#4c6d42);color:var(--glass-accent-ink,#fff8e1);font:inherit;cursor:pointer");
  head.append(shut);
  panel.append(head);
  if (links) {
    panel.append(
      el("iframe", {
        src: links.embed,
        title: `${title} on Spotify`,
        allow: "encrypted-media; clipboard-write",
        referrerPolicy: "strict-origin-when-cross-origin",
      }, `width:100%;height:152px;border:0;border-radius:12px;background:#1b2f3a`),
      el("a", { href: links.page, target: "_blank", rel: "noreferrer", textContent: "Open on Spotify ↗" }, "color:inherit;font-size:13px"),
    );
  } else panel.append(el("p", { textContent: "Playlist coming soon." }, "margin:0;font-weight:500"));
  (document.querySelector(".game-shell") ?? document.body).append(panel);
  window.addEventListener("keydown", escape, true);
  hold(true);
  // Leaving the house takes the music with it.
  unwatch = useGame.subscribe((state) => {
    if (state.scene !== "kappa") close();
  });
  // Opened on entry, focus stays with the game so WASD still walks.
  if (focus) shut.focus();
}

/* ------------------------------------------- the house's background player */
/*
 * On entry the playlist starts by itself (Spotify's iFrame API, `play()` right
 * after the tap or key that opened the door) and keeps playing in the
 * background the whole time you are in the house. A small chip shows what's
 * on; hiding it only tucks the player away (it stays in the page, so the
 * music keeps going). Leaving the house removes it. Browsers that refuse
 * autoplay leave the chip's play button for one tap; visitors not signed in
 * to Spotify hear Spotify's previews.
 */
type SpotifyController = { play(): void; togglePlay(): void; destroy(): void };
type SpotifyApi = { createController(el: HTMLElement, o: Record<string, unknown>, cb: (c: SpotifyController) => void): void };
let api: Promise<SpotifyApi> | null = null;
let dock: HTMLElement | null = null;
let controller: SpotifyController | null = null;

function spotifyApi() {
  api ??= new Promise<SpotifyApi>((resolve) => {
    const w = window as unknown as { onSpotifyIframeApiReady?: (a: SpotifyApi) => void };
    w.onSpotifyIframeApiReady = resolve;
    document.head.append(el("script", { src: "https://open.spotify.com/embed/iframe-api/v1", async: true }));
  });
  return api;
}

export function partyAuto(on: boolean) {
  if (!on) {
    controller?.destroy();
    controller = null;
    dock?.remove();
    if (dock) hold(false);
    dock = null;
    return;
  }
  if (dock || !/^[A-Za-z0-9]{22}$/.test(KAPPA_MUSIC.id)) return;
  dock = el("aside", { className: "game-modal kappa-party" }, "position:fixed;z-index:55;left:max(12px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));width:min(300px,calc(100vw - 24px));box-sizing:border-box;padding:6px;display:grid;gap:4px;font:600 13px var(--font-ui,system-ui,sans-serif)");
  dock.setAttribute("aria-label", "Kappa Sigma party music");
  for (const type of ["pointerdown", "keydown", "wheel"]) dock.addEventListener(type, (e) => e.stopPropagation());
  const player = el("div", {}, "border-radius:10px;overflow:hidden;height:80px");
  const mount = el("div", {});
  player.append(mount);
  const toggle = el("button", { type: "button", textContent: "Hide player" }, "justify-self:end;min-height:32px;padding:0 10px;border-radius:8px;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer");
  toggle.onclick = () => {
    const shown = player.style.height === "0px";
    // Tucked, not removed: the iframe stays in the page so the music plays on.
    player.style.height = shown ? "80px" : "0px";
    toggle.textContent = shown ? "Hide player" : "♪ Party music";
  };
  dock.append(player, toggle);
  (document.querySelector(".game-shell") ?? document.body).append(dock);
  hold(true);
  const mine = dock;
  void spotifyApi().then((a) => {
    if (dock !== mine) return;
    a.createController(mount, { uri: `spotify:${KAPPA_MUSIC.kind}:${KAPPA_MUSIC.id}`, width: "100%", height: 80 }, (c) => {
      if (dock !== mine) return c.destroy();
      controller = c;
      c.play();
    });
  });
}
