/**
 * The golf scene root (PLAN_GOLF §2.2): mounts the current hole, plays the
 * round's shot paths back in real time, drives the meter clock and the
 * camera, and owns the keyboard, pointer and QA handles. All rules and
 * physics live in core/golf; this only shows them.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../../core/store";
import { daylightClock } from "../../core/timeOfDay";
import { golfCourseFor, golfView } from "../../core/golfSites";
import { registerGameQa } from "../../core/gameQa";
import { courseOf } from "../../core/golf/courses";
import { hintFor, hintTrouble } from "../../core/golf/preview";
import { holeOf, pinOf, strokeContext, totalOf, parOf } from "../../core/golf/round";
import { holeField, treesOf, type HoleField } from "../../core/golf/terrain";
import { SAMPLE_DT } from "../../core/golf/simulate";
import { contactTime } from "../../core/golf/shot";
import { botPlan, botShot, type Policy } from "../../core/golf/bot";
import { mulberry32 } from "../../core/golf/wind";
import { useStage, type Tier } from "../../../stage/contract";
import { GolfHole } from "./GolfHole";
import { GolfBall, ballView } from "./GolfBall";
import { GolfBackdrop } from "./GolfBackdrop";
import { GolfGreenGrid } from "./GolfGreenGrid";
import { GolfSky } from "./GolfSky";
import { flybackNudge, postcard } from "./compose";
import { GolfCart, ride, rideMs, ridePose, RIDE_DELAY } from "./cart";
import { GolfGolfer } from "./GolfGolfer";
import { pinView } from "./PinMarker";
import { windCarry } from "./windCarry";
import * as cam from "./camera";
import {
  aimAt,
  aimBy,
  distText,
  clubBy,
  cycleType,
  next,
  press,
  relief,
  settled,
  setAim,
  setPaused,
  shapeBy,
  skipIntro,
  startRound,
  tickMeter,
  toggleMap,
  useGolf,
} from "./store";
import { finishRound } from "./finish";
import { golfAim, heldAim, useGolfKeys } from "./input";
import { keys } from "../../core/input";
import { golfSound } from "./sfx";

/** The hour golf holds by default, and the golden-hour option. */
export const GOLF_DAY = 14.8;
export const GOLF_GOLDEN = 17.6;
const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const INTRO_MS = 4400;
const REST_MS = 1100;
const HOLED_MS = 1900;

/** QA: playback speed and the bot that times the presses. */
const qa = { speed: 1, auto: null as Policy | null, autoAt: 0, rng: mulberry32(7), introU: -1, rideU: -1, postcard: null as null | { score: number; groundShare: number; nearest: number }, plan: null as null | { club: string; type: string; power: number; aimDeg: number } };

function qaState() {
  const s = useGolf.getState();
  const r = s.round;
  const p = r?.players[r.turn];
  const field = r ? holeField(courseOf(r.course), holeOf(r), pinOf(r)) : null;
  const pin = r ? pinOf(r) : null;
  const ctx = r && r.phase === "address" ? strokeContext(r, { aim: s.aim }) : null;
  return {
    view: s.view,
    course: s.course,
    mode: r?.mode,
    hole: r ? r.holes[r.hole] + 1 : 0,
    holeIndex: r?.hole,
    par: r ? holeOf(r).par : 0,
    phase: r?.phase ?? "sheet",
    strokes: p?.strokes ?? 0,
    toPar: r && p ? totalOf(p) - r.holes.reduce((sum, h, i) => sum + (p.card[i] !== null ? courseOf(r.course).holes[h].par : 0), 0) : 0,
    lie: ctx?.launch.lie.surface ?? p?.lie.surface,
    club: s.club,
    type: s.type,
    shape: s.shape,
    aimDeg: +((s.aim * 180) / Math.PI).toFixed(2),
    distanceToPin: p && pin ? +Math.hypot(p.ball.x - pin[0], p.ball.z - pin[1]).toFixed(2) : 0,
    wind: ctx ? { speed: +ctx.wind.speed.toFixed(2), toward: +ctx.wind.toward.toFixed(3) } : null,
    ball: p ? { x: +p.ball.x.toFixed(2), y: +(field?.height(p.ball.x, p.ball.z) ?? 0).toFixed(2), z: +p.ball.z.toFixed(2) } : null,
    meter: { phase: s.meter.phase, power: +s.meter.power.toFixed(3), contact: +s.meter.contact.toFixed(3) },
    card: p?.card ?? [],
    total: p ? totalOf(p) : 0,
    par18: r ? parOf(r) : 0,
    label: s.label,
    last: r?.last ? { outcome: r.last.record.outcome, surface: r.last.record.surface, label: r.last.record.label, carry: +r.last.record.carry.toFixed(1) } : null,
    tut: s.tut,
    paused: s.paused,
    overview: s.overview,
    plan: qa.plan,
    postcard: qa.postcard,
  };
}
function qaAct(name: string, value?: unknown) {
  const v = (value ?? {}) as Record<string, unknown>;
  if (name === "start") {
    const g = useGame.getState();
    startRound({
      course: (v.course as "stanford" | "korea") ?? golfCourseFor(g.world),
      mode: (v.mode as "full" | "quick" | "practice" | "daily") ?? "practice",
      hole: (v.hole as number) ?? 0,
      seed: v.seed as number | undefined,
      pin: v.pin as 0 | 1 | 2 | undefined,
      tutorial: !!v.tutorial,
    });
  } else if (name === "skip") skipIntro();
  else if (name === "set") {
    const s = useGolf.getState();
    useGolf.setState({
      club: (v.club as never) ?? s.club,
      type: (v.type as never) ?? s.type,
      shape: (v.shape as number) ?? s.shape,
    });
    if (typeof v.aimDeg === "number") setAim((v.aimDeg * Math.PI) / 180);
  } else if (name === "press") press(typeof v.atMs === "number" ? v.atMs : performance.now());
  else if (name === "auto") {
    qa.auto = value === "sensible" || value === "steady" || value === "beginner" ? value : null;
    qa.autoAt = 0;
  } else if (name === "speed") qa.speed = Math.max(1, Math.min(16, Number(value) || 1));
  else if (name === "plan") {
    // QA: the sensible bot's intended shot, for scripts that drive the keys.
    const r = useGolf.getState().round;
    if (r && r.phase === "address") {
      const p = botPlan(r, "sensible");
      qa.plan = { club: p.club, type: p.type, power: p.power, aimDeg: (p.aim * 180) / Math.PI };
    }
  } else if (name === "introAt") qa.introU = typeof value === "number" ? value : -1;
  else if (name === "rideAt") qa.rideU = typeof value === "number" ? value : -1;
  else if (name === "next") next();
  else if (name === "relief") relief();
  else if (name === "pause") setPaused(!!value);
  else if (name === "map") toggleMap(value as boolean | undefined);
  else if (name === "aim") aimBy(((Number(value) || 0) * Math.PI) / 180);
  else if (name === "club") clubBy(Number(value) || 0);
  else if (name === "type") cycleType();
  else if (name === "shape") shapeBy(Number(value) || 0);
  else if (name === "aimAt") aimAt(Number(v.x), Number(v.z));
}

/**
 * QA "auto": the bot chooses the shot, then the meter is driven through the
 * real press path with time stamps that produce the bot's power and
 * contact (presses land on frames, as a person's do).
 */
function autoStep(t: number) {
  const s = useGolf.getState();
  const r = s.round;
  if (!qa.auto || !r || s.paused) return;
  if (r.phase === "intro") return skipIntro();
  if (r.phase === "card" && t - s.since > 900) return next();
  if (r.phase !== "address") return;
  const m = s.meter;
  if (m.phase === "idle") {
    if (t - s.since < 500) return;
    const shot = botShot(r, qa.auto, qa.rng);
    useGolf.setState({ club: shot.club, type: shot.type, shape: shot.shape, aim: shot.aim });
    // Rebuild the meter for the chosen club (window), then start.
    clubBy(0);
    qa.autoAt = 0;
    (qa as { shot?: typeof shot }).shot = shot;
    press(t);
    return;
  }
  const shot = (qa as { shot?: { power: number; contact: number } }).shot;
  if (!shot) return;
  if (m.phase === "up" && t >= m.t0 + shot.power * m.period * 1000) press(m.t0 + Math.min(shot.power, 1.1) * m.period * 1000);
  else if (m.phase === "down") {
    const at = contactTime(m, shot.contact);
    if (t >= at) press(at);
  }
}

const tmpPose = cam.pose(),
  addressPose = cam.pose(),
  current = cam.pose(),
  landPose = cam.pose();
const lookAt = new THREE.Vector3();
const pinP = new THREE.Vector3();
let pinD = -1;

export function Golf() {
  const world = useGame((s) => s.world);
  const tier = (useStage((s) => s.tier) ?? "high") as Tier;
  const courseId = useGolf((s) => (s.round ? s.round.course : golfCourseFor(world)));
  const holeIndex = useGolf((s) => (s.round ? s.round.holes[s.round.hole] : 0));
  const pinIndex = useGolf((s) => (s.round ? s.round.pins[s.round.hole] : 1));
  const course = courseOf(courseId);
  const hole = course.holes[holeIndex];
  const pin = hole.pins[pinIndex];
  const field: HoleField = useMemo(() => holeField(course, hole, pin), [course, hole, pin]);
  const seg = useMemo(() => cam.segments(hole.line), [hole]);
  const nudge = useMemo(() => flybackNudge(treesOf(hole)), [hole]);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const st = useRef({ cut: "", arcKey: "", last: 0, landSide: 1, sound: 0, lastPhase: "", eventIdx: 0 });

  useEffect(() => {
    useGolf.setState({ view: "sheet", round: null, course: golfCourseFor(useGame.getState().world), paused: false, overview: false, label: "" });
    const unQa = registerGameQa("golf", { state: qaState, act: qaAct });
    // Golf plays in bright afternoon light by default (golden hour is an
    // option on the tee sheet); the hold is released on the way out.
    const held = !daylightClock.heldBy || daylightClock.heldBy === "golf";
    if (held) {
      daylightClock.heldBy = "golf";
      daylightClock.hour = GOLF_DAY;
    }
    return () => {
      unQa();
      qa.auto = null;
      qa.speed = 1;
      void held;
      if (daylightClock.heldBy === "golf") daylightClock.heldBy = null;
      useGolf.setState({ view: "sheet", round: null, paused: false });
    };
  }, []);
  useEffect(() => {
    const far = camera.far,
      near = camera.near;
    camera.far = 3800;
    camera.near = 0.15;
    camera.updateProjectionMatrix();
    return () => {
      camera.far = far;
      camera.near = near;
      camera.updateProjectionMatrix();
    };
  }, [camera]);
  useGolfKeys();

  useFrame((_, delta) => {
    const g = useGame.getState();
    const t = performance.now();
    const s = useGolf.getState();
    const r = s.round;
    const reduced = reducedMotion();
    const portrait = size.width < size.height;
    const h = field.height;
    if (!g.paused && !s.paused) {
      // QA presses first: they carry their own time stamps, as key events do.
      autoStep(t);
      tickMeter(t);
      heldAim(Math.min(delta, 0.1), keys.has("shift"));
    }
    if (!r || r.phase !== "rest") ride.on = false;
    if (r) {
      const pb = r.players[r.turn].ball;
      golfAim.pinDistance = Math.hypot(pb.x - pin[0], pb.z - pin[1]);
    }
    // ---------------------------------------------------- the ball
    const v = ballView;
    const playing = r && r.phase === "flight" && r.last;
    let elapsed = 0;
    if (r && playing && r.last) {
      const res = r.last.result;
      elapsed = ((t - s.since) / 1000) * qa.speed;
      const n = res.path.length / 3;
      const f = Math.min(n - 1, elapsed / SAMPLE_DT);
      const i = Math.floor(f),
        k = f - i,
        j = Math.min(n - 1, i + 1);
      v.x = res.path[i * 3] + (res.path[j * 3] - res.path[i * 3]) * k;
      v.y = res.path[i * 3 + 1] + (res.path[j * 3 + 1] - res.path[i * 3 + 1]) * k;
      v.z = res.path[i * 3 + 2] + (res.path[j * 3 + 2] - res.path[i * 3 + 2]) * k;
      v.visible = !(res.outcome === "water" && f >= n - 2) && !(res.outcome === "holed" && f >= n - 1.5);
      // Tracer: every other sample so far, in the air.
      let m = 0;
      const hangSamples = res.hang / SAMPLE_DT;
      for (let a = 0; a <= Math.min(i, hangSamples + 1) && m < 160; a += 2) {
        v.trail[m * 3] = res.path[a * 3];
        v.trail[m * 3 + 1] = res.path[a * 3 + 1];
        v.trail[m * 3 + 2] = res.path[a * 3 + 2];
        m++;
      }
      v.trailN = r.last.record.input.club === "P" ? 0 : m;
      // Sounds on events as playback passes them.
      const events = res.events;
      while (st.current.eventIdx < events.length && events[st.current.eventIdx].t <= elapsed) {
        golfSound(events[st.current.eventIdx], r.course);
        st.current.eventIdx++;
      }
      if (elapsed >= res.duration + 0.05) settled();
    } else if (r) {
      const p = r.players[r.turn];
      if (r.phase === "rest" && r.last) {
        const rest = r.last.record;
        const showRest = rest.outcome === "rest";
        v.x = showRest ? rest.rest.x : rest.next.x;
        v.z = showRest ? rest.rest.z : rest.next.z;
        v.y = h(v.x, v.z);
        v.visible = true;
        // The cart ride to the ball (none for putts, short hops, reduced motion).
        const rd = rideMs(r, hole, reduced);
        const into = (t - s.since) * qa.speed - RIDE_DELAY;
        ride.on = rd > 0 && (into > 0 || qa.rideU >= 0);
        if (ride.on) {
          ride.u = qa.rideU >= 0 ? qa.rideU : Math.min(1, into / rd);
          ridePose(h, rest.from.x, rest.from.z, rest.next.x, rest.next.z, ride.u);
        }
        if (t - s.since > (rd ? RIDE_DELAY + rd : REST_MS) / qa.speed && !s.paused && qa.rideU < 0) next();
      } else if (r.phase === "holed" || r.phase === "card" || r.phase === "done") {
        v.visible = false;
        if (r.phase === "holed" && t - s.since > HOLED_MS / qa.speed) next();
        if (r.phase === "done") finishRound();
      } else {
        v.x = p.ball.x;
        v.z = p.ball.z;
        v.y = h(v.x, v.z);
        v.visible = true;
      }
      if (r.phase !== "flight") st.current.eventIdx = 0;
      v.trailN = r.phase === "rest" ? v.trailN : 0;
      if (r.phase === "intro" && qa.introU < 0 && (reduced || t - s.since > INTRO_MS)) skipIntro();
    } else {
      v.visible = false;
      v.trailN = 0;
    }
    // ------------------------------------------ the aim hint at address
    v.carry.on = v.roll.on = false;
    v.arcN = 0;
    v.grid = false;
    v.readN = 0;
    const address = r && r.phase === "address";
    let reach = 150;
    let putt = false;
    if (r && address) {
      const p = r.players[r.turn];
      putt = s.club === "P";
      const ctx = strokeContext(r, { aim: s.aim });
      v.windX = ctx.wind.x;
      v.windZ = ctx.wind.z;
      const dx = Math.sin(s.aim),
        dz = -Math.cos(s.aim);
      const y0 = h(p.ball.x, p.ball.z);
      if (!putt) {
        const hint = hintFor(ctx.course.tuning, s.club, s.type, s.shape, ctx.launch.lie, ctx.launch.greenside);
        reach = hint.total;
        // The aim line: dots on the ground out to the carry, spaced wider
        // with distance so they read the same on screen.
        let m = 0;
        for (let f = 2.5; f < hint.carry - 2 && m < 160; f += 2.5 + f * 0.06) {
          const x = p.ball.x + dx * f,
            z = p.ball.z + dz * f;
          v.arc[m * 3] = x;
          v.arc[m * 3 + 1] = h(x, z) + 0.05;
          v.arc[m * 3 + 2] = z;
          m++;
        }
        v.arcN = m;
        void y0;
        // The carry ring sits where a pure shot lands in today's wind.
        const wc = windCarry(ctx.course.tuning, s.club, s.type, s.shape, ctx.launch.lie, ctx.launch.greenside, ctx.wind.x, ctx.wind.z, s.aim);
        const cx = p.ball.x + dx * wc.fwd + Math.cos(s.aim) * wc.side,
          cz = p.ball.z + dz * wc.fwd + Math.sin(s.aim) * wc.side;
        v.carry.x = cx;
        v.carry.z = cz;
        v.carry.y = h(cx, cz);
        v.carry.on = true;
        v.carry.amber = hintTrouble(hole, cx, cz);
        const rx = p.ball.x + dx * hint.total,
          rz = p.ball.z + dz * hint.total;
        v.roll.x = rx;
        v.roll.z = rz;
        v.roll.y = h(rx, rz);
        v.roll.on = hint.total - hint.carry > 2;
      } else {
        // Putting: a straight dotted line to the hole's distance, and the grid.
        const d = Math.hypot(pin[0] - p.ball.x, pin[1] - p.ball.z);
        const n = Math.min(160, Math.ceil(d / 0.25));
        for (let a = 1; a <= n; a++) {
          const f = (a / n) * d;
          const x = p.ball.x + dx * f,
            z = p.ball.z + dz * f;
          v.arc[(a - 1) * 3] = x;
          v.arc[(a - 1) * 3 + 1] = h(x, z) + 0.015;
          v.arc[(a - 1) * 3 + 2] = z;
        }
        v.arcN = n;
        v.grid = true;
        reach = d;
      }
    }
    if (r && (r.phase === "flight" || r.phase === "rest") && r.last) {
      v.windX = r.last.record.wind.x;
      v.windZ = r.last.record.wind.z;
    }
    // ----------------------------------------------------- the camera
    const p = r?.players[r.turn];
    const bx = p ? p.ball.x : hole.tee[0],
      bz = p ? p.ball.z : hole.tee[1];
    const aimNow = r && address ? s.aim : Math.atan2(pin[0] - bx, -(pin[1] - bz));
    cam.address(addressPose, h, bx, bz, aimNow, reach, portrait, putt || (!!p && p.lie.surface === "green" && !address), pin[0], pin[1]);
    let cut = "";
    if (!r) {
      // Tee sheet: a slow drift over the hole.
      const u = ((t / 1000) * 0.03) % 1;
      cam.intro(tmpPose, h, 0.15 + 0.6 * (0.5 - 0.5 * Math.cos(u * Math.PI * 2)), hole.line, seg, addressPose);
      cam.copyPose(current, tmpPose);
      cut = "sheet";
    } else if (r.phase === "intro") {
      const pc = postcard(hole, portrait);
      if (import.meta.env.VITE_QA) qa.postcard = { score: +pc.score.toFixed(3), groundShare: +pc.groundShare.toFixed(3), nearest: +pc.nearest.toFixed(1) };
      cam.intro(tmpPose, h, qa.introU >= 0 ? qa.introU : Math.min(1, (t - s.since) / INTRO_MS), hole.line, seg, addressPose, pc.pose, nudge);
      cam.copyPose(current, tmpPose);
      cut = "intro";
    } else if (s.overview) {
      cam.overview(tmpPose, h, bx, bz, pin[0], pin[1], portrait);
      cut = "overview";
      cam.copyPose(current, tmpPose);
    } else if (r.phase === "address") {
      cut = `address-${r.log.length}-${r.turn}`;
      if (st.current.cut !== cut) cam.copyPose(current, addressPose);
      else cam.lerpPose(current, addressPose, 1 - Math.exp(-delta * 10));
    } else if (r.phase === "flight" && r.last) {
      const rec = r.last.record;
      const res = r.last.result;
      const isPutt = rec.input.club === "P";
      const long = res.carry > 90 && !reduced;
      if (long && elapsed > 0.7 && res.hang > 1.2) {
        cut = `land-${r.log.length}`;
        if (st.current.cut !== cut) {
          st.current.landSide = rec.input.aim > Math.atan2(res.land.x - rec.from.x, -(res.land.z - rec.from.z)) ? -1 : 1;
          cam.landing(landPose, h, res.land.x, res.land.z, rec.from.x, rec.from.z, st.current.landSide);
          cam.copyPose(current, landPose);
        }
        current.tx += (v.x - current.tx) * (1 - Math.exp(-delta * 12));
        current.ty += (v.y + 0.3 - current.ty) * (1 - Math.exp(-delta * 12));
        current.tz += (v.z - current.tz) * (1 - Math.exp(-delta * 12));
      } else {
        cut = `follow-${r.log.length}`;
        if (st.current.cut !== cut && !st.current.cut.startsWith("address")) cam.copyPose(current, addressPose);
        // Behind the ball, rising with it; putts stay low.
        const dx = Math.sin(rec.input.aim),
          dz = -Math.cos(rec.input.aim);
        const back = isPutt ? 3.4 : 9;
        tmpPose.px = v.x - dx * back;
        tmpPose.pz = v.z - dz * back;
        tmpPose.py = Math.max(h(tmpPose.px, tmpPose.pz) + (isPutt ? 1.2 : 2.6), v.y * 0.6 + h(v.x, v.z) * 0.4 + (isPutt ? 1 : 2));
        tmpPose.tx = v.x + dx * (isPutt ? 2 : 12);
        tmpPose.tz = v.z + dz * (isPutt ? 2 : 12);
        tmpPose.ty = v.y + (isPutt ? 0 : 0.5);
        cam.lerpPose(current, tmpPose, 1 - Math.exp(-delta * (isPutt ? 3 : 4)));
      }
    } else if (r.phase === "rest" && ride.on) {
      // Follow the cart from behind and above.
      cut = "ride";
      const hx = Math.sin(ride.heading),
        hz = Math.cos(ride.heading);
      tmpPose.px = ride.x - hx * 7.5;
      tmpPose.pz = ride.z - hz * 7.5;
      tmpPose.py = Math.max(h(tmpPose.px, tmpPose.pz), ride.y) + 3.4;
      tmpPose.tx = ride.x + hx * 9;
      tmpPose.tz = ride.z + hz * 9;
      tmpPose.ty = h(tmpPose.tx, tmpPose.tz) + 0.8;
      cam.lerpPose(current, tmpPose, 1 - Math.exp(-delta * (ride.u < 0.15 ? 3 : 6)));
    } else if (r.phase === "rest") {
      cut = st.current.cut;
      current.tx += (v.x - current.tx) * (1 - Math.exp(-delta * 6));
      current.ty += (v.y - current.ty) * (1 - Math.exp(-delta * 6));
      current.tz += (v.z - current.tz) * (1 - Math.exp(-delta * 6));
    } else if (r.phase === "holed" || r.phase === "card" || r.phase === "done") {
      cut = "holed";
      // A short push-in on the cup (none with reduced motion).
      const k = reduced ? 0 : Math.min(1, (t - s.since) / 2500);
      tmpPose.tx = pin[0];
      tmpPose.tz = pin[1];
      tmpPose.ty = h(pin[0], pin[1]) + 0.2;
      const ax = Math.sin(aimNow),
        az = -Math.cos(aimNow);
      const back = 5 - 2.4 * k;
      tmpPose.px = pin[0] - ax * back;
      tmpPose.pz = pin[1] - az * back;
      tmpPose.py = h(pin[0], pin[1]) + 1.6 - 0.5 * k;
      if (st.current.cut !== "holed") cam.copyPose(current, tmpPose);
      else cam.lerpPose(current, tmpPose, 1 - Math.exp(-delta * 4));
    }
    st.current.cut = cut;
    camera.position.set(current.px, current.py, current.pz);
    lookAt.set(current.tx, current.ty, current.tz);
    camera.lookAt(lookAt);
    // The flag on screen (or the way to it) for the HUD's pin marker.
    pinView.on = !!r && r.phase === "address" && !s.overview && !s.paused;
    if (pinView.on && r) {
      camera.updateMatrixWorld();
      pinP.set(pin[0], h(pin[0], pin[1]) + 2.4, pin[1]).project(camera);
      const behind = pinP.z > 1;
      let nx = pinP.x,
        ny = pinP.y;
      if (behind) {
        nx = -nx;
        ny = -ny;
      }
      pinView.off = behind || Math.abs(nx) > 0.96 || Math.abs(ny) > 0.96;
      pinView.x = 0.5 + nx * 0.5;
      pinView.y = 0.5 - ny * 0.5;
      if (pinView.off) {
        // Push an off-screen point out along its direction from the centre.
        const l = Math.max(Math.abs(nx), Math.abs(ny)) || 1;
        pinView.x = 0.5 + (nx / l) * 0.5;
        pinView.y = 0.5 - (ny / l) * 0.5;
      }
      pinView.angle = Math.atan2(-ny, nx);
      const pb = r.players[r.turn].ball;
      const d = Math.hypot(pin[0] - pb.x, pin[1] - pb.z);
      if (Math.abs(d - pinD) > 0.05) {
        pinD = d;
        pinView.text = d < 30 ? `${d.toFixed(1)} m` : distText(r.course, d);
      }
    }
    const fov = portrait ? 62 : 50;
    // The far ranges sit 0.8-1.8 km out: hold golf's clip planes even if
    // the scene camera rig re-applies its own after mount (it did under load).
    if (Math.abs(camera.fov - fov) > 0.01 || camera.far !== 3800 || camera.near !== 0.15) {
      camera.fov = fov;
      camera.far = 3800;
      camera.near = 0.15;
      camera.updateProjectionMatrix();
    }
    v.camX = current.px;
    v.camY = current.py;
    v.camZ = current.pz;
    golfView.x = (current.tx + current.px) / 2;
    golfView.z = (current.tz + current.pz) / 2;
  }, -5);

  return (
    <group>
      <GolfHole key={`${courseId}-${hole.id}-${tier}`} hole={hole} course={courseId} tier={tier} />
      <GolfBackdrop key={`bd-${courseId}`} course={courseId} hole={hole} tier={tier} />
      <GolfBall key={`ball-${hole.id}-${pinIndex}`} field={field} pin={pin} tier={tier} />
      <GolfGreenGrid key={`grid-${hole.id}`} field={field} />
      <GolfGolfer field={field} />
      <GolfCart roof={courseId === "korea" ? "#2f4f7a" : "#2f6b3f"} />
      <GolfSky hole={hole} tint={courseId === "korea" ? "#e9edf2" : "#fbf6ee"} mist={courseId === "korea" ? "#eef2f3" : "#f4f5f2"} />
    </group>
  );
}
