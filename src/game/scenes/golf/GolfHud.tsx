/**
 * The golf HUD (PLAN_GOLF §5, §6): the tee sheet, the hole chip, wind and
 * map, the club row with type and shape, the meter and the Swing button,
 * the result line, hole and round cards, the pause card with rules and
 * relief, the first-round tutorial, and a polite live line for screen
 * readers. Chips are buttons with labels; positions are inline styles; the
 * meter, map and scorecard are canvases.
 */
import { useEffect, useMemo, useRef } from "react";
import { useGame } from "../../core/store";
import { CLUB, SHOT_TYPES } from "../../core/golf/clubs";
import { courseOf } from "../../core/golf/courses";
import { hintFor, playsAs } from "../../core/golf/preview";
import { holeOf, pinOf, strokeContext, totalOf, type Mode, type Round } from "../../core/golf/round";
import { holeLength } from "../../core/golf/terrain";
import { lieText, scoreName, toParText } from "../../core/golf/rules";
import { puttScale } from "../../core/golf/shot";
import { dayNumber } from "../../core/daily";
import { daylightClock } from "../../core/timeOfDay";
import { useState } from "react";
import type { CourseId } from "../../core/golf/types";
import { GolfMeter, type MeterInfo } from "./GolfMeter";
import { GolfMap } from "./GolfMap";
import {
  aimBy,
  backToSheet,
  canMulligan,
  mulligan,
  clubBy,
  cycleType,
  distText,
  next,
  press,
  relief,
  setPaused,
  setSpeed,
  shapeBy,
  skipIntro,
  startRound,
  toggleMap,
  unitsOf,
  useGolf,
  windText,
} from "./store";
import { HowToPlay, useHelp } from "./HowToPlay";
import { PinMarker } from "./PinMarker";
import "./golf.css";

const K = ({ children }: { children: React.ReactNode }) => <kbd className="golf-kbd">{children}</kbd>;
const touchFirst = () => typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

/* ---------------------------------------------------------- tee sheet */
function TeeSheet({ course }: { course: CourseId }) {
  const c = courseOf(course);
  const speed = useGolf((s) => s.speed);
  const bests = useGame((s) => s.save.bests);
  const memories = useGame((s) => s.save.memories);
  const record = bests?.[`golf.${course}.round`];
  const played = (i: number) => bests?.[`golf.${course}.h${i + 1}`] !== undefined;
  const first = !memories?.includes("golf.tutorial");
  const daily = dayNumber() % c.holes.length;
  const start = (mode: Mode, hole?: number) =>
    startRound({ course, mode, hole, seed: mode === "daily" ? dayNumber() * 31 + (course === "korea" ? 7 : 3) : undefined, pin: first && mode !== "daily" ? 1 : undefined, tutorial: first && (mode === "full" || mode === "quick" || (mode === "practice" && hole === 0)) });
  const go = useGame((s) => s.go);
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const par = c.holes.reduce((s, h) => s + h.par, 0);
  return (
    <section className="golf-sheet" aria-labelledby="golf-sheet-title">
      <header>
        <small>{course === "korea" ? "Mountain course · metres" : "Parkland · yards"}</small>
        <h1 id="golf-sheet-title">{c.name}</h1>
        <p>
          {c.holes.length} holes · par {par}
          {record !== undefined ? ` · course record ${record}` : ""}
        </p>
      </header>
      <div className="golf-modes">
        <button ref={ref} className="primary-button" onClick={() => start("full")}>
          Full round <span>{c.holes.length} holes</span>
        </button>
        <button className="quiet-button" onClick={() => start("quick")}>
          Quick three <span>holes 1–3, par {c.holes.slice(0, 3).reduce((s, h) => s + h.par, 0)}</span>
        </button>
        <button className="quiet-button" onClick={() => start("daily", daily)}>
          Daily hole <span>today: {c.holes[daily].name}</span>
        </button>
      </div>
      <details className="golf-practice">
        <summary>Practice a hole</summary>
        <div>
          {c.holes.map((h, i) => (
            <button key={h.id} className="quiet-button" disabled={i > 0 && !played(i) && !played(i - 1)} onClick={() => start("practice", i)}>
              {i + 1}. {h.name} <span>par {h.par}</span>
            </button>
          ))}
        </div>
      </details>
      <div className="golf-sheet-row">
        <span>Meter</span>
        {(["standard", "relaxed"] as const).map((v) => (
          <button key={v} className={`golf-chip${speed === v ? " is-on" : ""}`} aria-pressed={speed === v} onClick={() => setSpeed(v)}>
            {v === "standard" ? "Standard" : "Relaxed"}
          </button>
        ))}
      </div>
      <LightRow course={course} />
      <button className="quiet-button" onClick={() => useHelp.setState({ from: "sheet" })}>
        How to play <span>swing, clubs, aim, wind, putting, scoring</span>
      </button>
      <Rules course={course} />
      <button className="quiet-button" onClick={() => go("hub")}>
        Back to the island
      </button>
    </section>
  );
}

/** Play in the light of the visit, or hold the golden hour (dusk under the
 * lamps at Pine Terraces). Released when you leave the course. */
function LightRow({ course }: { course: CourseId }) {
  const [golden, setGolden] = useState(() => daylightClock.heldBy === "golf" && daylightClock.hour > 16);
  void course;
  const set = (on: boolean) => {
    if (daylightClock.heldBy && daylightClock.heldBy !== "golf") return;
    daylightClock.heldBy = "golf";
    daylightClock.hour = on ? 17.6 : 14.8;
    setGolden(on);
  };
  return (
    <div className="golf-sheet-row">
      <span>Light</span>
      <button className={`golf-chip${!golden ? " is-on" : ""}`} aria-pressed={!golden} onClick={() => set(false)}>
        Afternoon
      </button>
      <button className={`golf-chip${golden ? " is-on" : ""}`} aria-pressed={golden} onClick={() => set(true)}>
        Golden hour
      </button>
    </div>
  );
}

function Rules({ course }: { course: CourseId }) {
  return (
    <details className="golf-rules">
      <summary>Rules</summary>
      <ul>
        <li>Stroke play: every stroke counts, tap-ins included. No mulligans, no gimmes.</li>
        <li>Water and red penalty areas: one stroke; drop within two club-lengths of where the ball crossed, not nearer the hole.</li>
        {course === "korea" ? (
          <li>Out of bounds off the tee: play the forward OB tee, lying 3 (hitting 4), as on many Korean courses. Elsewhere: stroke and distance.</li>
        ) : (
          <li>Out of bounds: stroke and distance. Replay from where you hit, one penalty stroke.</li>
        )}
        <li>Unplayable: take relief from the pause card for one stroke.</li>
        <li>Maximum score is double par; the ball is picked up there.</li>
        <li>The flagstick stays in. Play the ball as it lies.</li>
      </ul>
    </details>
  );
}

/* ---------------------------------------------------------- play HUD */
const DEG = Math.PI / 180;

function useMeterInfo(round: Round | null): MeterInfo {
  const club = useGolf((s) => s.club);
  const type = useGolf((s) => s.type);
  const shape = useGolf((s) => s.shape);
  const turn = round?.turn ?? 0;
  const log = round?.log.length ?? 0;
  return useMemo(() => {
    if (!round || round.phase !== "address") return { ticks: [], putt: null };
    const ctx = strokeContext(round, { aim: 0 });
    if (club === "P") {
      const scale = puttScale(ctx.distance);
      const fmt = (m: number) => `${m < 10 ? m.toFixed(1) : Math.round(m)} m`;
      return { ticks: [0.25, 0.5, 0.75, 1].map((k) => fmt(k * scale)), putt: { scale, ghost: Math.min(1, (ctx.distance + 0.3) / scale) } };
    }
    const hint = hintFor(ctx.course.tuning, club, type, shape, ctx.launch.lie, ctx.launch.greenside);
    const yd = unitsOf(round.course) === "yd";
    return { ticks: [0.25, 0.5, 0.75, 1].map((k) => `${Math.round((hint.carry * k) / (yd ? 0.9144 : 1))}`), putt: null };
  }, [round, club, type, shape, turn, log]);
}

function WindChip({ round }: { round: Round }) {
  const aim = useGolf((s) => s.aim);
  const ctx = strokeContext(round, { aim });
  const w = ctx.wind;
  // Arrow relative to the aim line: up = with you, down = into you.
  const rel = (w.toward - aim) / DEG;
  const into = Math.cos(w.toward - aim);
  const words = w.speed < 0.4 ? "Calm" : into > 0.6 ? "Helping" : into < -0.6 ? "Into you" : Math.sin(w.toward - aim) > 0 ? "Left to right" : "Right to left";
  return (
    <div className="golf-chip golf-wind" aria-label={`Wind ${windText(round.course, w.speed)}, ${words}`}>
      <svg viewBox="-12 -12 24 24" width="26" height="26" aria-hidden="true" style={{ transform: `rotate(${rel}deg)` }}>
        <path d="M0 -10 L6 2 L1.6 0.6 L1.6 10 L-1.6 10 L-1.6 0.6 L-6 2 Z" fill="currentColor" />
      </svg>
      <span>
        <b>{windText(round.course, w.speed)}</b>
        <small>{words}</small>
      </span>
    </div>
  );
}

function HoleChip({ round }: { round: Round }) {
  const hole = holeOf(round);
  const p = round.players[round.turn];
  const played = round.holes.reduce((s, h, i) => s + (p.card[i] !== null ? courseOf(round.course).holes[h].par : 0), 0);
  const toPar = totalOf(p) - played;
  return (
    <div className="golf-chip golf-hole">
      <b>Hole {round.holes[round.hole] + 1}</b>
      <span>
        Par {hole.par} · {distText(round.course, holeLength(hole))}
      </span>
      <span>
        Stroke {p.strokes + (round.phase === "address" ? 1 : 0)}
        {round.holes.length > 1 ? ` · ${toParText(toPar)}` : ""}
      </span>
    </div>
  );
}

function DistanceChip({ round }: { round: Round }) {
  const aim = useGolf((s) => s.aim);
  const club = useGolf((s) => s.club);
  const p = round.players[round.turn];
  const hole = holeOf(round);
  const pin = pinOf(round);
  const pa = playsAs(hole, p.ball, pin);
  const ctx = strokeContext(round, { aim });
  const onGreen = ctx.launch.lie.surface === "green" || club === "P";
  let line = "";
  if (onGreen) {
    const climb = pa.elevation;
    line = Math.abs(climb) < 0.03 ? "level" : `${climb > 0 ? "uphill" : "downhill"} ${Math.abs(climb).toFixed(2)} m`;
    // Where the aim line passes the hole: cups left or right.
    const off = Math.sin(aim - Math.atan2(pin[0] - p.ball.x, -(pin[1] - p.ball.z))) * pa.distance;
    const cups = off / 0.108;
    if (Math.abs(cups) >= 0.25) line += ` · aim ${Math.abs(cups).toFixed(1)} cups ${cups > 0 ? "right" : "left"}`;
  } else if (Math.abs(pa.elevation) >= 1) {
    const yd = unitsOf(round.course) === "yd";
    line = `plays ${Math.round(pa.playsAs / (yd ? 0.9144 : 1))} (${pa.elevation > 0 ? "+" : "−"}${Math.round(Math.abs(pa.elevation) / (yd ? 0.9144 : 1))})`;
  }
  return (
    <div className="golf-chip golf-dist">
      <b>{onGreen ? `${pa.distance.toFixed(1)} m` : distText(round.course, pa.distance)}</b>
      <span>{onGreen ? "to the hole" : "to the pin"}</span>
      {line && <small>{line}</small>}
      <small>{lieText(ctx.launch.lie)}</small>
    </div>
  );
}

function ClubRow({ round, touch }: { round: Round; touch: boolean }) {
  const club = useGolf((s) => s.club);
  const type = useGolf((s) => s.type);
  const shape = useGolf((s) => s.shape);
  const ctx = strokeContext(round, { aim: 0 });
  const c = CLUB[club];
  const hint = club === "P" ? null : hintFor(ctx.course.tuning, club, type, shape, ctx.launch.lie, ctx.launch.greenside);
  const shapes = ["Big draw", "Draw", "Straight", "Fade", "Big fade"];
  return (
    <div className="golf-clubs" role="group" aria-label="Club">
      <button className="golf-chip golf-step" aria-label="Longer club" onClick={() => clubBy(-1)}>
        ◀
      </button>
      <div className="golf-club">
        <b>{c.name}</b>
        <span>{hint ? `${distText(round.course, hint.carry)} carry` : "Putter"}</span>
      </div>
      <button className="golf-chip golf-step" aria-label="Shorter club" onClick={() => clubBy(1)}>
        ▶
      </button>
      {c.types.length > 1 && (
        <button className="golf-chip" aria-label={`Shot type ${SHOT_TYPES[type].name}`} onClick={cycleType}>
          {SHOT_TYPES[type].name}
          {!touch && <K>I</K>}
        </button>
      )}
      {club !== "P" && (
        <button className="golf-chip golf-shape" aria-label={`Shape: ${shapes[shape + 2]}. Tap for a fade, long-press for a draw`} onClick={() => shapeBy(shape >= 2 ? -4 : 1)} onContextMenu={(e) => (e.preventDefault(), shapeBy(-1))}>
          <svg viewBox="-10 -10 20 20" width="20" height="20" aria-hidden="true">
            <circle r="8" fill="none" stroke="currentColor" strokeWidth="1.5" />
            <path d={`M0 7 Q ${shape * 5} 0 ${shape * 2.2} -7`} fill="none" stroke="currentColor" strokeWidth="2" />
          </svg>
          {shapes[shape + 2]}
        </button>
      )}
    </div>
  );
}

function Scorecard({ round }: { round: Round }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const c = courseOf(round.course);
    const p = round.players[0];
    const n = round.holes.length;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth,
      H = cv.clientHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    const ctx = cv.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const colW = W / (n + 2);
    const rowH = H / 3;
    ctx.font = "600 13px system-ui, -apple-system, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const rows = ["Hole", "Par", "You"];
    rows.forEach((label, j) => {
      ctx.fillStyle = j === 0 ? "rgba(255,255,255,0.16)" : j === 1 ? "rgba(255,255,255,0.06)" : "rgba(255,255,255,0)";
      ctx.fillRect(0, j * rowH, W, rowH);
      ctx.fillStyle = "#dfe8f0";
      ctx.fillText(label, colW / 2, j * rowH + rowH / 2);
    });
    let total = 0,
      par = 0;
    round.holes.forEach((h, i) => {
      const x = colW * (i + 1) + colW / 2;
      const hp = c.holes[h].par;
      ctx.fillStyle = "#f7f9fc";
      ctx.fillText(String(h + 1), x, rowH / 2);
      ctx.fillText(String(hp), x, rowH * 1.5);
      const s = p.card[i];
      if (s !== null) {
        total += s;
        par += hp;
        const d = s - hp;
        // Birdie circled, eagle double-circled, bogey squared (as on a card).
        ctx.strokeStyle = d < 0 ? "#ffd45c" : "#cfd8e0";
        ctx.lineWidth = 1.5;
        if (d < 0) {
          ctx.beginPath();
          ctx.arc(x, rowH * 2.5, 11, 0, Math.PI * 2);
          ctx.stroke();
          if (d < -1) {
            ctx.beginPath();
            ctx.arc(x, rowH * 2.5, 14, 0, Math.PI * 2);
            ctx.stroke();
          }
        } else if (d > 0) {
          ctx.strokeRect(x - 11, rowH * 2.5 - 11, 22, 22);
          if (d > 1) ctx.strokeRect(x - 14, rowH * 2.5 - 14, 28, 28);
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillText(String(s), x, rowH * 2.5);
      }
    });
    const tx = colW * (n + 1) + colW / 2;
    ctx.fillStyle = "#f7f9fc";
    ctx.fillText("Tot", tx, rowH / 2);
    ctx.fillText(String(c.holes.filter((_, i) => round.holes.includes(i)).reduce((s, h) => s + h.par, 0)), tx, rowH * 1.5);
    ctx.fillText(total ? `${total} (${toParText(total - par)})` : "–", tx, rowH * 2.5);
  }, [round]);
  const p = round.players[0];
  const text = round.holes.map((h, i) => `Hole ${h + 1}: ${p.card[i] ?? "not played"}`).join(", ");
  return <canvas ref={ref} className="golf-card-grid" role="img" aria-label={`Scorecard. ${text}. Total ${totalOf(p)}.`} />;
}

function HoleCard({ round }: { round: Round }) {
  const hole = holeOf(round);
  const p = round.players[0];
  const s = p.card[round.hole] ?? p.strokes;
  const name = p.picked ? "Picked up" : scoreName(s, hole.par);
  // One line of stat: the longest drive or a holed putt.
  const shots = round.log.filter((r) => r.hole === round.hole && r.player === 0);
  const drive = shots.find((r, i) => i === 0 && hole.par > 3);
  const lastPutt = [...shots].reverse().find((r) => r.input.club === "P" && r.holed && !r.tapIn);
  const stat = lastPutt
    ? `Holed from ${Math.hypot(lastPutt.from.x - lastPutt.rest.x, lastPutt.from.z - lastPutt.rest.z).toFixed(1)} m`
    : drive
      ? `Drive ${distText(round.course, drive.total)}`
      : "";
  const last = round.hole + 1 >= round.holes.length;
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <section className="golf-card" aria-live="polite">
      <small>
        Hole {round.holes[round.hole] + 1} · {hole.name} · par {hole.par}
      </small>
      <h2>{name}</h2>
      <p>
        {s} {s === 1 ? "stroke" : "strokes"}
        {stat ? ` · ${stat}` : ""}
      </p>
      {round.holes.length > 1 && <Scorecard round={round} />}
      <button ref={ref} className="primary-button" data-golf-swing onClick={() => next()}>
        {last ? "Finish round" : "Next hole"}
      </button>
    </section>
  );
}

function IntroCard({ round }: { round: Round }) {
  const hole = holeOf(round);
  const c = courseOf(round.course);
  return (
    <section className="golf-intro" onClick={skipIntro}>
      <small>
        {c.name} · hole {round.holes[round.hole] + 1} of {c.holes.length}
      </small>
      <h2>{hole.name}</h2>
      <p>
        Par {hole.par} · {distText(round.course, holeLength(hole))}
      </p>
      <p className="golf-note">{hole.note}</p>
      <button className="golf-chip" data-golf-swing onClick={skipIntro}>
        Skip <K>Space</K>
      </button>
    </section>
  );
}

function PauseCard({ round }: { round: Round }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const speed = useGolf((s) => s.speed);
  const go = useGame((s) => s.go);
  const canRelief = round.phase === "address";
  return (
    <section className="golf-pause" role="dialog" aria-modal="true" aria-labelledby="golf-pause-title">
      <h2 id="golf-pause-title">Paused</h2>
      <button ref={ref} className="primary-button" onClick={() => setPaused(false)}>
        Keep playing
      </button>
      <button className="quiet-button" disabled={!canRelief} onClick={relief}>
        Take relief (+1)
        <span>Drop within two club-lengths, not nearer the hole</span>
      </button>
      <div className="golf-sheet-row">
        <span>Meter</span>
        {(["standard", "relaxed"] as const).map((v) => (
          <button key={v} className={`golf-chip${speed === v ? " is-on" : ""}`} aria-pressed={speed === v} onClick={() => setSpeed(v)}>
            {v === "standard" ? "Standard" : "Relaxed"}
          </button>
        ))}
      </div>
      <button className="quiet-button" onClick={() => useHelp.setState({ from: "pause" })}>
        How to play
      </button>
      <Controls />
      <Rules course={round.course} />
      <button className="quiet-button" onClick={backToSheet}>
        Back to the tee sheet
      </button>
      <button className="quiet-button" onClick={() => go("hub")}>
        Leave the course
      </button>
    </section>
  );
}

function Controls() {
  return (
    <details className="golf-rules">
      <summary>Controls</summary>
      <ul>
        <li>
          Aim <K>A</K> <K>D</K> or <K>←</K> <K>→</K>, hold <K>Shift</K> for fine. Or drag on the course.
        </li>
        <li>
          Club <K>J</K> <K>L</K> (also <K>W</K> <K>S</K>, <K>↑</K> <K>↓</K>). Shot type <K>I</K>. Draw / fade <K>U</K> <K>O</K>.
        </li>
        <li>
          Swing <K>Space</K> three times: start, power, contact (on the green line). Putts take two. Also <K>K</K> or <K>Enter</K>.
        </li>
        <li>
          Map <K>V</K>. Pause <K>Esc</K>; Esc before the second press puts the club down.
        </li>
      </ul>
    </details>
  );
}

const TUTORIAL = [
  "",
  "Aim: turn with A and D (or drag on the course). The dots show a flat, windless shot.",
  "Club: the caddie picked one. J and L change it; the ring shows its carry.",
  "Swing: press Space to start, again to set power, and a third time as the bar crosses the green line.",
  "On the green: arrows slide downhill. The yellow dots are the caddie's read. Two presses: start, then power.",
];
const TUTORIAL_TOUCH = [
  "",
  "Aim: drag on the course. The dots show a flat, windless shot.",
  "Club: the caddie picked one. ◀ ▶ change it; the ring shows its carry.",
  "Swing: tap Swing to start, again to set power, and a third time as the bar crosses the green line.",
  "On the green: arrows slide downhill. The yellow dots are the caddie's read. Two taps: start, then power.",
];

/** Reduced motion: no cart ride; the cut to the next address comes up
 * out of a short dip to dark instead (Web Animations, no CSS). */
function RideFade({ phase }: { phase?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef(phase);
  useEffect(() => {
    const was = last.current;
    last.current = phase;
    if (was !== "rest" || phase !== "address") return;
    if (typeof matchMedia !== "function" || !matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    ref.current?.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: 380, easing: "ease-out" });
  }, [phase]);
  return <div ref={ref} aria-hidden="true" style={{ position: "fixed", inset: 0, background: "#0d1712", opacity: 0, pointerEvents: "none" }} />;
}

export function GolfHud() {
  const g = useGame();
  const view = useGolf((s) => s.view);
  const course = useGolf((s) => s.course);
  const round = useGolf((s) => s.round);
  const label = useGolf((s) => s.label);
  const strike = useGolf((s) => s.strike);
  const overview = useGolf((s) => s.overview);
  const paused = useGolf((s) => s.paused);
  const tut = useGolf((s) => s.tut);
  const announce = useGolf((s) => s.announce);
  const meterPhase = useGolf((s) => s.meter.phase);
  const touch = useMemo(touchFirst, []);
  const help = useHelp((s) => s.from);
  const info = useMeterInfo(round);
  if (g.result) return null;
  const phase = round?.phase;
  const hidden = g.paused || g.panel !== "none";
  return (
    <div className="golf-hud" data-phase={phase ?? view} hidden={hidden}>
      <p className="golf-live" aria-live="polite">
        {announce}
      </p>
      {view === "sheet" && !help && <TeeSheet course={course} />}
      {help && (
        <HowToPlay
          onClose={() => {
            if (help === "play") setPaused(false);
            useHelp.setState({ from: null });
          }}
        />
      )}
      {round && view === "play" && (
        <>
          <div className="golf-top">
            <HoleChip round={round} />
            {phase === "address" && <WindChip round={round} />}
            <div className="golf-top-actions">
              {phase === "address" && (
                <button className={`golf-chip${overview ? " is-on" : ""}`} aria-pressed={overview} onClick={() => toggleMap()}>
                  Map {!touch && <K>V</K>}
                </button>
              )}
              {phase === "address" && canMulligan(round) && (
                <button className="golf-chip" onClick={mulligan} aria-label="Mulligan: replay the last shot (practice, no penalty)">
                  Retake
                </button>
              )}
              {phase === "rest" && (
                <button className="golf-chip" onClick={next}>
                  Skip {!touch && <K>Space</K>}
                </button>
              )}
              <button
                className="golf-chip golf-step"
                aria-label="How to play"
                onClick={() => {
                  setPaused(true);
                  useHelp.setState({ from: "play" });
                }}
              >
                ?
              </button>
              <button className="golf-chip" onClick={() => setPaused(true)} aria-label="Golf menu: relief, rules, leave">
                Menu {!touch && <K>Esc</K>}
              </button>
            </div>
          </div>
          {phase === "intro" && <IntroCard round={round} />}
          {phase === "address" && !overview && <DistanceChip round={round} />}
          {phase === "address" && overview && <GolfMap />}
          {phase === "address" && !overview && !paused && !help && <GolfMap mini />}
          <PinMarker />
          <RideFade phase={phase} />
          {(phase === "rest" || phase === "holed" || phase === "flight") && (label || strike) && (
            <div className="golf-result" role="status">
              {strike && phase === "flight" && <small>{strike}</small>}
              {label && <b>{label}</b>}
            </div>
          )}
          {phase === "card" && <HoleCard round={round} />}
          {phase === "address" && tut > 0 && (
            <div className="golf-tut" role="status">
              <small>Tip {Math.min(tut, 4)} of 4</small>
              <span>{(touch ? TUTORIAL_TOUCH : TUTORIAL)[tut]}</span>
              <button className="golf-chip" onClick={() => useGolf.setState({ tut: 0 })}>
                Skip tips
              </button>
            </div>
          )}
          {phase === "address" && !paused && !help && (
            <div className="golf-bottom">
              <GolfMeter info={info} onPress={press} />
              <div className="golf-row">
                <ClubRow round={round} touch={touch} />
                <div className="golf-aim" role="group" aria-label="Aim">
                  <button className="golf-chip golf-step" aria-label="Aim left" onClick={() => aimBy(-0.5 * DEG)}>
                    ↺
                  </button>
                  <button className="golf-chip golf-step" aria-label="Aim right" onClick={() => aimBy(0.5 * DEG)}>
                    ↻
                  </button>
                </div>
                <button
                  className="golf-swing"
                  data-golf-swing
                  aria-label={meterPhase === "idle" ? "Swing: start" : meterPhase === "up" ? "Set power" : "Contact"}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    press(e.timeStamp);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.stopPropagation();
                      press(e.timeStamp);
                    }
                  }}
                >
                  {meterPhase === "idle" ? "Swing" : meterPhase === "up" ? "Power" : "Hit"}
                  {!touch && <K>Space</K>}
                </button>
              </div>
            </div>
          )}
          {paused && !help && <PauseCard round={round} />}
        </>
      )}
    </div>
  );
}
