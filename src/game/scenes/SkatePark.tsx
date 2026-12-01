import { StaticBatch } from "../world/StaticBatch";
import { screenOverlayNoOcclude } from "../world/screenOverlay";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
  type MouseEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { setViewZoom, viewZoom, zoomedOffset } from "../engine/camera";
import { usePresented } from "../engine/presented";

const skateOffset = new THREE.Vector3();
import { runtime, useGame } from "../core/store";
import { useLauncher, useLauncherHosted } from "../core/launchers";
import { useJuice } from "./juice/Juice";
import { ResultCard } from "../ui/ResultCard";
import { useSoundLoop } from "./useSoundLoop";
import { claimEscape, endGameMode, startGameMode, useGameMode } from "../core/gameMode";
import { keys, movement, movementSpeed, touch } from "../core/input";
import { footstep, sound } from "../core/sound";
import { Box, Ball, Character, Cylinder } from "../world/Models";
import { gameIsActive } from "./InteriorProps";
import { SkateParkTerrain } from "./SkateParkTerrain";
import {
  SKATE,
  SKATE_EXIT,
  SKATE_GOALS,
  SKATE_LETTERS,
  idleSkateInput,
  isCleanLine,
  newSkateGame,
  skateComboValue,
  skateGoalMet,
  skateGoalsMet,
  skateHeight,
  stepSkate,
  type SkateGoalId,
  type SkateState,
  type SkateTrick,
} from "../core/skate";
import { registerGameQa } from "../core/gameQa";
import { dayNumber, reportRun } from "../core/daily";
import "./skate-park.css";
import { is, KEYMAP } from "../core/keymap";
import { KeyHint } from "../ui/KeyHint";

const S = SKATE.worldScale;
const ridingKeys = new Set([
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  " ",
  "shift",
  ...KEYMAP.optionPrev,
  ...KEYMAP.optionNext,
]);
type Hold = "left" | "right" | "push" | "brake" | "grind";
function snapshot(g: SkateState) {
  return {
    time: Math.max(0, Math.ceil(SKATE.duration - g.time)),
    phase: g.phase,
    speed: Math.round(g.speed * S * 3.6),
    feedback: g.messageTime > 0 ? g.message : "",
    grinding: g.rail >= 0,
    score: g.score,
    combo: g.count ? skateComboValue(g) : 0,
    multiplier: Math.min(6, g.count),
    manual: g.manual ? g.needle : null,
    letters: g.letters,
    goals: g.goals.map((id) => [id, skateGoalMet(id, g)] as const),
  };
}
type Result = {
  score: number;
  combo: number;
  bestCombo: number;
  newBest: boolean;
  goals: (readonly [SkateGoalId, boolean])[];
  clean: boolean;
  mode: SkateState["mode"];
};

function Skateboard() {
  return (
    <group>
      <Box p={[0, 0.15, 0]} s={[0.48, 0.1, 1.36]} c="#a96440" />
      <Box p={[0, 0.21, 0]} s={[0.44, 0.025, 1.26]} c="#34423c" />
      {[-0.62, 0.62].map((z) => (
        <Box
          key={z}
          p={[0, 0.23, z]}
          s={[0.44, 0.09, 0.24]}
          r={[z > 0 ? -0.2 : 0.2, 0, 0]}
          c="#34423c"
        />
      ))}
      {[-0.43, 0.43].map((z) => (
        <group key={z}>
          <Box p={[0, 0.1, z]} s={[0.61, 0.06, 0.09]} c="#a3aaa1" />
          {[-0.28, 0.28].map((x) => (
            <Cylinder
              key={x}
              p={[x, 0.07, z]}
              s={[0.105, 0.12, 0.105]}
              r={[0, 0, Math.PI / 2]}
              c="#f0dfb9"
            />
          ))}
        </group>
      ))}
    </group>
  );
}

function Skater({
  game,
  active,
}: {
  game: React.RefObject<SkateState>;
  active: boolean;
}) {
  const rig = useRef<THREE.Group>(null),
    body = useRef<THREE.Group>(null),
    board = useRef<THREE.Group>(null);
  const color = useGame((s) => s.save.color);
  useFrame(() => {
    if (!rig.current || !active) return;
    const g = game.current;
    rig.current.position.set(g.x * S, g.y, g.z * S);
    rig.current.rotation.y = g.heading;
    const slopeX =
      (skateHeight(g.x + 0.05, g.z) - skateHeight(g.x - 0.05, g.z)) / (0.1 * S);
    const slopeZ =
      (skateHeight(g.x, g.z + 0.05) - skateHeight(g.x, g.z - 0.05)) / (0.1 * S);
    const pitch = g.grounded
      ? Math.atan(-slopeX * Math.sin(g.heading) + slopeZ * Math.cos(g.heading))
      : 0;
    rig.current.rotation.x = pitch;
    const trickProgress = g.trick
      ? Math.min(1, g.trickTime / g.trickDuration)
      : 0;
    if (board.current) {
      board.current.rotation.z =
        g.trick === "kickflip" ? trickProgress * Math.PI * 2 : 0;
      board.current.rotation.y =
        g.trick === "shove-it" ? trickProgress * Math.PI * 2 : 0;
    }
    if (body.current) {
      body.current.position.y = g.bailTime ? 0.15 : g.grounded ? 0.55 : 0.8;
      body.current.rotation.z = g.bailTime ? 1.15 : g.rail >= 0 ? 0.12 : 0;
    }
  });
  return (
    <group ref={rig} visible={active}>
      <group ref={board}>
        <Skateboard />
      </group>
      <group ref={body} position={[0, 0.55, 0]} rotation={[0, Math.PI / 2, 0]}>
        <Box p={[-0.28, -0.12, 0]} s={[0.2, 0.22, 0.25]} c="#f4e8d3" />
        <Box p={[0.28, -0.12, 0]} s={[0.2, 0.22, 0.25]} c="#f4e8d3" />
        {[-0.26, 0.26].map((x) => (
          <Box
            key={x}
            p={[x, 0.06, -0.05]}
            s={[0.2, 0.37, 0.24]}
            r={[0.2, 0, x * 0.8]}
            c="#384c4c"
          />
        ))}
        <Box p={[0, 0.51, -0.06]} s={[0.67, 0.65, 0.43]} c={color} />
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * 0.48, 0.65, 0]}
            rotation={[0.1, 0, side * -0.55]}
          >
            <Box p={[0, -0.08, 0]} s={[0.22, 0.45, 0.25]} c={color} />
            <Ball p={[0, -0.32, 0]} s={[0.12, 0.13, 0.12]} c="#efc5a0" />
          </group>
        ))}
        <Box p={[0, 1.15, 0]} s={[0.73, 0.65, 0.64]} c="#efc5a0" />
        <Box p={[0, 1.44, 0]} s={[0.8, 0.28, 0.72]} c="#c27346" />
        <Box p={[0, 1.38, 0.25]} s={[0.82, 0.14, 0.52]} c="#c27346" />
        {[-0.17, 0.17].map((x) => (
          <Ball
            key={x}
            p={[x, 1.16, 0.33]}
            s={[0.04, 0.055, 0.03]}
            c="#333b36"
          />
        ))}
      </group>
    </group>
  );
}

/** Standalone 44×52 open-air scene: no generic wooden shell or ROOM-clamped Walker. */
export function SkateParkInterior() {
  const game = useRef(newSkateGame());
  const input = useRef(idleSkateInput());
  const held = useRef(new Set<string>()),
    pointers = useRef(new Map<number, Hold>()),
    uiKeys = useRef(new Set<Hold>());
  const riding = useGameMode((s) => s.active?.id === "skate");
  const [overview, setOverview] = useState(true);
  const [view, setView] = useState(() => snapshot(game.current));
  const [mode, setMode] = useState<SkateState["mode"]>("free");
  const blocked = useGame((s) => s.paused || s.panel !== "none");
  const color = useGame((s) => s.save.color),
    hat = useGame((s) => s.save.hat);
  const gl = useThree((s) => s.gl);
  const portal = useMemo(
    () => ({ current: gl.domElement.parentElement! }),
    [gl],
  );
  const clock = useRef(0);
  const walker = useRef<THREE.Group>(null);
  const follow = useRef(new THREE.Vector3(0, 0, 16));
  const cameraTarget = useRef(new THREE.Vector3());
  const parkFog = useRef({ fog: null as THREE.Fog | null, near: 0, far: 0 });
  const cameraOffset = useMemo(() => new THREE.Vector3(22, 30, 34), []);
  const active = () => {
    const state = useGame.getState();
    // Other minigames pause at an exit prompt; walking must still leave it.
    return (
      runtime.active &&
      (riding
        ? gameIsActive() && useGameMode.getState().active?.id === "skate"
        : !state.paused && state.panel === "none")
    );
  };

  useEffect(() => {
    runtime.x = 0;
    runtime.z = 23;
    runtime.target = null;
    runtime.path = [];
    return () => {
      runtime.moving = false;
    };
  }, []);
  useEffect(() => {
    const close = () => {
      const state = useGame.getState();
      if (state.paused || state.panel !== "none") return;
      // Escape abandons the current line/run without evaluating rewards.
      game.current = newSkateGame();
      input.current = idleSkateInput();
      setOverview(true);
    };
    window.addEventListener("interior-game-close", close);
    return () => window.removeEventListener("interior-game-close", close);
  }, []);
  useEffect(() => {
    const clear = () => {
      held.current.clear();
      pointers.current.clear();
      uiKeys.current.clear();
      input.current = idleSkateInput();
      keys.clear();
      touch.x = touch.z = 0;
    };
    clear();
    if (!riding || blocked) return clear;
    const down = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const target = e.target as HTMLElement;
      if (
        !ridingKeys.has(key) ||
        !active() ||
        target.closest("input,textarea,select,[contenteditable=true]") ||
        (key === " " && target.closest("button,a"))
      )
        return;
      e.preventDefault();
      e.stopImmediatePropagation();
      held.current.add(key);
      if (e.repeat) return;
      if (key === " ") input.current.jump = true;
      if (is("optionPrev", key)) input.current.trick = "kickflip";
      else if (is("optionNext", key)) input.current.trick = "shove-it";
    };
    const up = (e: KeyboardEvent) => {
      held.current.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", clear);
    return () => {
      clear();
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", clear);
    };
  }, [riding, blocked]);

  useFrame(({ camera, size, scene }, delta) => {
    const dt = Math.min(delta, 0.05),
      g = game.current;
    if (active()) {
      if (riding) {
        const h = held.current,
          ptr = pointers.current,
          ui = uiKeys.current;
        const has = (name: Hold) => {
          if (ui.has(name)) return true;
          for (const v of ptr.values()) if (v === name) return true;
          return false;
        };
        input.current.push =
          h.has("w") || h.has("arrowup") || has("push")
            ? 1
            : Math.max(0, -touch.z);
        input.current.steer =
          Number(h.has("d") || h.has("arrowright") || has("right")) -
          Number(h.has("a") || h.has("arrowleft") || has("left")) +
          touch.x;
        input.current.brake =
          h.has("s") || h.has("arrowdown") || has("brake") || touch.z > 0.3;
        input.current.grind = h.has("shift") || has("grind");
        const before = frameBefore;
        before.grounded = g.grounded;
        before.trick = g.trick;
        before.score = g.score;
        before.phase = g.phase;
        before.bail = g.bailTime;
        before.label = g.lastTrick;
        before.letters = g.letters;
        const pushing = input.current.push > 0.2;
        stepSkate(g, input.current, delta);
        const board: [number, number, number] = [g.x * S, g.y * S + 1.2, g.z * S];
        if (g.letters !== before.letters) {
          sound(g.letters === 15 ? "perfect" : "ui-confirm");
          if (g.letters === 15) useGame.getState().earnStamp("stanford.josh");
        }
        if (g.phase !== before.phase && g.phase === "done") finishRun(g);
        else if (g.bailTime > before.bail) {
          sound("miss");
          fx.shake(0.6);
          fx.haptic("score");
        } else if (g.score > before.score) {
          // A banked combo: the clean landing, with the trick that ended it.
          sound("land");
          const [x, y] = fx.at(board);
          const gain = g.score - before.score;
          fx.pop(`${before.label || "Line"} +${gain.toLocaleString("en-US")}`, x, y, gain >= 800 ? "great" : "good");
          fx.haptic("tap");
          if (gain >= 800) fx.shake(0.25);
          // Passing the run record mid-run: say so once, right when it happens.
          const target = runBest.current;
          if (g.mode !== "free" && target > 0 && before.score <= target && g.score > target) {
            runBest.current = 0;
            fx.banner("New best!", "great");
            sound("perfect", { delay: 0.1 });
          }
        } else if (!before.grounded && g.grounded) sound("bounce", { gain: 0.6 });
        else if (before.grounded && !g.grounded) sound("swish");
        else if (g.trick && g.trick !== before.trick) sound("swish", { gain: 1.2 });
        else if (pushing && !pushedRef.current && g.grounded) sound("bounce", { gain: 0.35 });
        pushedRef.current = pushing;
        // Rolling wheels follow the speed; a grind sings higher and sparks.
        const grinding = g.rail >= 0;
        wheels.current?.set(Math.min(1, g.speed / 9) * (grinding ? 1 : 0.75) + (grinding ? 0.25 : 0));
        if (grinding) {
          sparkClock.current += delta;
          if (sparkClock.current > 0.12) {
            sparkClock.current = 0;
            const [x, y] = fx.at([board[0], board[1] - 1, board[2]]);
            fx.ring(x, y, "great");
          }
        } else sparkClock.current = 0;
        input.current.jump = false;
        input.current.trick = null;
        runtime.x = g.x * S;
        runtime.z = g.z * S;
        runtime.moving = false;
        useGame.getState().setNear("");
        clock.current += dt;
        if (clock.current > 0.075) {
          setView(snapshot(g));
          clock.current = 0;
        }
      } else {
        let [dx, dz] = movement();
        if (Math.hypot(dx, dz) > 0.1) {
          const x = dx;
          dx = x * 0.83 + dz * 0.55;
          dz = dz * 0.83 - x * 0.55;
          runtime.target = null;
        } else if (runtime.target) {
          const [x, z] = runtime.target,
            distance = Math.hypot(x - runtime.x, z - runtime.z);
          if (distance < 0.2) runtime.target = null;
          else {
            dx = (x - runtime.x) / distance;
            dz = (z - runtime.z) / distance;
          }
        }
        runtime.moving = Math.hypot(dx, dz) > 0.1;
        const walking = movementSpeed(5);
        const px = runtime.x,
          pz = runtime.z;
        runtime.x = THREE.MathUtils.clamp(
          runtime.x + dx * walking * dt,
          -20.5,
          20.5,
        );
        runtime.z = THREE.MathUtils.clamp(
          runtime.z + dz * walking * dt,
          -24.5,
          25,
        );
        if (Math.hypot(runtime.x - px, runtime.z - pz) > 0.0001) footstep();
        if (runtime.moving) runtime.heading = Math.atan2(dx, dz);
        if (walker.current) {
          walker.current.position.set(
            runtime.x,
            skateHeight(runtime.x / S, runtime.z / S),
            runtime.z,
          );
          walker.current.rotation.y = runtime.heading;
        }
        useGame
          .getState()
          .setNear(
            runtime.z > SKATE_EXIT[1] - 1 &&
              Math.abs(runtime.x - SKATE_EXIT[0]) < 3.5
              ? "exit"
              : "",
          );
      }
    }
    // Fixed isometric orientation makes steering readable; follow exposes the park's real size.
    cameraTarget.current.set(
      overview ? 0 : runtime.x * 0.92,
      0,
      overview ? 0 : runtime.z * 0.92,
    );
    follow.current.lerp(cameraTarget.current, 1 - Math.exp(-dt * 4));
    const fit = Math.max(
      5,
      Math.min((size.width - 36) / 65, (size.height - 210) / 56),
    );
    const zoom = THREE.MathUtils.damp(
      viewZoom(camera),
      overview ? fit : size.width < 700 ? 23 : 29,
      5,
      dt,
    );
    skateOffset.copy(cameraOffset);
    zoomedOffset(camera, skateOffset, zoom, size.height);
    cameraTarget.current.copy(follow.current).add(skateOffset);
    camera.position.lerp(cameraTarget.current, 1 - Math.exp(-dt * 5));
    camera.lookAt(follow.current.x, 0.7, follow.current.z);
    setViewZoom(camera, zoom, size.height);
    // The room fog (65–160 in view depth) is tuned for the hall cameras.
    // This telephoto sits 90–480 units out, so the fog swallowed the park:
    // a blank backdrop-coloured slab in Park view, grey haze while riding.
    // Start the haze behind the park, at whatever distance the camera is.
    const fog = scene.fog;
    if (fog instanceof THREE.Fog && usePresented.getState().scene === "skate") {
      if (parkFog.current.fog !== fog)
        parkFog.current = { fog, near: fog.near, far: fog.far };
      const d = camera.position.distanceTo(follow.current);
      fog.near = d + 50;
      fog.far = d + 260;
    }
  });
  useEffect(
    () => () => {
      // Hand the room fog back as it was (a new scene's fog is its own object).
      const { fog, near, far } = parkFog.current;
      if (fog) {
        fog.near = near;
        fog.far = far;
      }
    },
    [],
  );

  const finishRun = (g: SkateState) => {
    const store = useGame.getState();
    const best = store.recordBest("skate.combo", g.bestCombo);
    const run = store.recordBest("skate.score.run", g.score);
    const clean = isCleanLine(g);
    if (clean) store.countBest("skate.clean");
    const met = skateGoalsMet(g);
    if (g.mode === "daily") store.recordBest("skate.daily.goals", met);
    reportRun("skate", { mode: g.mode, score: g.score, daily: g.mode === "daily", stats: { goals: met, bails: g.stats.bails } });
    const newBest = !!run.improved && g.score > 0;
    setResult({
      score: g.score,
      combo: g.bestCombo,
      bestCombo: best.bests["skate.combo"] ?? g.bestCombo,
      newBest,
      goals: g.goals.map((id) => [id, skateGoalMet(id, g)] as const),
      clean,
      mode: g.mode,
    });
    sound(newBest || met === 3 ? "win" : "score");
    if (newBest || met === 3) fx.confetti();
  };
  const begin = (nextMode: SkateState["mode"]) => {
    if (!riding && !startGameMode("skate")) return;
    setResult(null);
    const record = useGame.getState().save.bests?.["skate.score.run"] ?? 0;
    runBest.current = record;
    setRunRecord(record);
    game.current = newSkateGame(nextMode, nextMode === "daily" ? dayNumber() : Math.floor(Math.random() * 1e9));
    game.current.x = THREE.MathUtils.clamp(runtime.x / S, -7, 7);
    game.current.z = THREE.MathUtils.clamp(runtime.z / S, -9, 9);
    game.current.y = skateHeight(game.current.x, game.current.z);
    input.current = idleSkateInput();
    runtime.target = null;
    runtime.path = [];
    runtime.moving = false;
    runtime.x = game.current.x * S;
    runtime.z = game.current.z * S;
    useGame.getState().setNear("");
    setMode(nextMode);
    setView(snapshot(game.current));
    setOverview(false);
  };
  const leaveBoard = () => {
    endGameMode();
    setOverview(true);
    // Shared mode restores the walking position and heading from boarding.
    runtime.target = null;
    runtime.path = [];
    runtime.moving = false;
    useGame.getState().setNear("");
  };
  const hold = (control: Hold) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      pointers.current.set(e.pointerId, control);
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      pointers.current.delete(e.pointerId);
    },
    onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => {
      pointers.current.delete(e.pointerId);
    },
    onLostPointerCapture: (e: PointerEvent<HTMLButtonElement>) => {
      pointers.current.delete(e.pointerId);
    },
    onKeyDown: (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if ([" ", "Enter"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        uiKeys.current.add(control);
      }
    },
    onKeyUp: (e: ReactKeyboardEvent<HTMLButtonElement>) => {
      if ([" ", "Enter"].includes(e.key)) {
        e.preventDefault();
        e.stopPropagation();
        uiKeys.current.delete(control);
      }
    },
    onBlur: () => {
      uiKeys.current.delete(control);
    },
  });
  const tap = (kind: "ollie" | SkateTrick) => {
    const fire = () => {
      if (!active()) return;
      if (kind === "ollie") input.current.jump = true;
      else input.current.trick = kind;
    };
    return {
      // Secondary touch pointers don't synthesize a click. Act on contact so
      // one thumb can push/steer while the other performs a trick.
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
        if (e.button !== 0) return;
        e.preventDefault();
        fire();
      },
      onClick: (e: MouseEvent<HTMLButtonElement>) => {
        // Keep native keyboard/assistive activation without double-firing a tap.
        if (e.detail === 0) fire();
      },
    };
  };
  const hosted = useLauncherHosted("skate");
  const fx = useJuice();
  const wheels = useSoundLoop(riding ? "wheels" : null);
  const pushedRef = useRef(false),
    sparkClock = useRef(0);
  const frameBefore = useMemo(
    () => ({ grounded: true, trick: null as SkateTrick | null, score: 0, phase: "riding" as SkateState["phase"], bail: 0, label: "", letters: 0 }),
    [],
  );
  const [result, setResult] = useState<null | Result>(null);
  // The run record to beat: shown in the score bar, cheered once when passed.
  const runBest = useRef(0);
  const [runRecord, setRunRecord] = useState(0);
  // Escape pauses a line in progress; on the result card it steps off.
  useEffect(
    () =>
      claimEscape("skate", () => {
        if (game.current.phase === "done") return false;
        useGame.setState({ paused: true });
      }),
    [],
  );
  useLauncher("skate", "skate-free", "Free skate", () => begin("free"), { enabled: !riding, hint: "Enter" });
  useLauncher("skate", "skate-run", "60s run", () => begin("run"), { enabled: !riding });
  useLauncher("skate", "skate-daily", "Daily run", () => begin("daily"), { enabled: !riding });
  const beginRef = useRef(begin);
  beginRef.current = begin;
  useEffect(
    () =>
      registerGameQa("skate", {
        state: () => {
          const g = game.current;
          return { mode: g.mode, phase: g.phase, score: g.score, combo: g.combo, count: g.count, speed: g.speed, message: g.message, goals: g.goals, letters: g.letters, stats: g.stats, time: g.time };
        },
        act: (name, value) => {
          const g = game.current;
          if (name === "start") beginRef.current((value as SkateState["mode"]) ?? "run");
          else if (name === "trick") input.current.trick = (value as SkateTrick) ?? "kickflip";
          else if (name === "jump") input.current.jump = true;
          else if (name === "set") Object.assign(g, value as Partial<SkateState>);
          else if (name === "finish") g.time = SKATE.duration - 0.01;
        },
      }),
    [],
  );
  return (
    <>
      <group
        scale={[S, 1, S]}
        onPointerDown={(e) => {
          if (riding || !active()) return;
          e.stopPropagation();
          runtime.target = [e.point.x, e.point.z];
          runtime.path = [];
        }}
      >
        <StaticBatch id="skate-terrain">
          <SkateParkTerrain />
        </StaticBatch>
      </group>
      {!riding && (
        <group ref={walker}>
          <Character player color={color} hat={hat} scale={0.8} />
        </group>
      )}
      <Skater game={game} active={riding} />
      {!blocked && (
        <Html onOcclude={screenOverlayNoOcclude}
          portal={portal}
          fullscreen
          zIndexRange={[28, 0]}
          calculatePosition={(_, __, size) => [size.width / 2, size.height / 2]}
          style={{ pointerEvents: "none" }}
        >
          <div
            className={`skate-ui${riding ? " is-riding" : ""}`}
            onKeyDown={(e) => {
              if (e.key === " " && (e.target as HTMLElement).closest("button"))
                e.stopPropagation();
            }}
            onKeyUp={(e) => {
              if (e.key === " " && (e.target as HTMLElement).closest("button"))
                e.stopPropagation();
            }}
            onClick={(e) => {
              if (e.detail > 0 && e.target instanceof HTMLButtonElement)
                e.target.blur();
            }}
          >
            <div className="skate-view-controls">
              <button
                className="skate-view"
                onClick={() => setOverview(!overview)}
              >
                {overview ? "Follow view" : "Park view"}
              </button>
              {riding && (
                <button onClick={() => useGame.setState({ paused: true })}>
                  Pause
                </button>
              )}
            </div>
            {!riding ? (
              hosted ? null : <section className="skate-card" aria-label="Skate park">
                <span className="skate-eyebrow">Bowl + street</span>
                <h2>Skate park</h2>
                <p>Find a line. Link flips and grinds.</p>
                <div className="skate-modes">
                  <button onClick={() => begin("free")}>Free skate</button>
                  <button onClick={() => begin("run")}>60s run</button>
                  <button onClick={() => begin("daily")}>Daily</button>
                </div>
              </section>
            ) : (
              <>
                <section className="skate-score" aria-label="Skate session">
                  <span>{mode !== "free" ? `${view.time}s` : "Free skate"}</span>
                  <span className="skate-banked">
                    <strong>{view.score.toLocaleString("en-US")}</strong>
                  </span>
                  <span>{view.speed} km/h</span>
                  {mode !== "free" && runRecord > 0 && (
                    <span className={`skate-record${view.score > runRecord ? " is-beaten" : ""}`}>
                      {view.score > runRecord ? "New best" : `Best ${runRecord.toLocaleString("en-US")}`}
                    </span>
                  )}
                  {view.combo > 0 && (
                    <span className={`skate-combo${view.multiplier >= 4 ? " is-hot" : ""}`} style={{ transform: `translateX(-50%) scale(${1 + 0.02 * view.multiplier})` }}>
                      <b>
                        {view.combo.toLocaleString("en-US")}
                        <small>×{view.multiplier}</small>
                      </b>
                    </span>
                  )}
                  {view.manual !== null && (
                    <span className="skate-needle" aria-hidden="true">
                      <i style={{ transform: `translateX(${(view.manual * 50).toFixed(1)}px)` }} />
                    </span>
                  )}
                </section>
                {mode !== "free" && view.phase !== "done" && (
                  <ul className="skate-goals" aria-label="Run goals">
                    {view.goals.map(([id, met]) => (
                      <li key={id} className={met ? "is-met" : ""}>
                        <span aria-hidden="true">{met ? "★" : "☆"}</span> {SKATE_GOALS[id]}
                      </li>
                    ))}
                    <li className="skate-letters" aria-label={`Letters ${SKATE_LETTERS.filter((_, i) => view.letters & (1 << i)).map((l) => l.letter).join("") || "none"}`}>
                      {SKATE_LETTERS.map((l, i) => (
                        <b key={l.letter} className={view.letters & (1 << i) ? "is-got" : ""}>
                          {l.letter}
                        </b>
                      ))}
                    </li>
                  </ul>
                )}
                <p className="skate-feedback" role="status">
                  {view.feedback}
                </p>
                {view.phase === "done" ? (
                  <section
                    className="skate-card skate-done"
                    aria-label="Skate run result"
                  >
                    <span className="skate-eyebrow">{result?.mode === "daily" ? "Daily run" : "Run complete"}</span>
                    <h2>{result?.clean ? "Clean Line" : "Nice line"}</h2>
                    {result && result.goals.length > 0 && (
                      <ul className="skate-goals is-result" aria-label={`${result.goals.filter(([, m]) => m).length} of 3 goals`}>
                        {result.goals.map(([id, met]) => (
                          <li key={id} className={met ? "is-met" : ""}>
                            <span aria-hidden="true">{met ? "★" : "☆"}</span> {SKATE_GOALS[id]}
                          </li>
                        ))}
                      </ul>
                    )}
                    <ResultCard
                      game="skate"
                      score={result?.score}
                      unit="points"
                      best={!!result?.newBest}
                      detail={result ? `Best combo ${result.combo.toLocaleString("en-US")}${result.newBest ? "" : ` · record ${result.bestCombo.toLocaleString("en-US")}`}` : undefined}
                      onReplay={() => begin(result?.mode ?? "run")}
                      onBack={leaveBoard}
                      backLabel="Step off"
                    />
                  </section>
                ) : (
                  <>
                    <div className="skate-steer" aria-label="Skate movement">
                      <button {...hold("push")} className="skate-push">
                        Push <kbd>W ↑</kbd>
                      </button>
                      <button {...hold("left")} aria-label="Steer left">
                        ↶ <kbd>A</kbd>
                      </button>
                      <button {...hold("brake")}>
                        Brake <kbd>S</kbd>
                      </button>
                      <button {...hold("right")} aria-label="Steer right">
                        ↷ <kbd>D</kbd>
                      </button>
                    </div>
                    <div className="skate-tricks" aria-label="Skate tricks">
                      <button className="skate-ollie" {...tap("ollie")}>
                        Ollie <kbd>Space</kbd>
                      </button>
                      <button {...tap("kickflip")}>
                        Kickflip <KeyHint action="optionPrev" />
                      </button>
                      <button {...tap("shove-it")}>
                        Shove-it <KeyHint action="optionNext" />
                      </button>
                      <button
                        {...hold("grind")}
                        className={view.grinding ? "is-grinding" : ""}
                      >
                        Hold to grind <kbd>Shift</kbd>
                      </button>
                      <button className="skate-stepoff" onClick={leaveBoard}>
                        Step off
                      </button>
                    </div>
                    <p className="skate-hint">Flip at speed. Manual (S) or grind to link. <span className="skate-esc"><kbd>Esc</kbd> pause</span></p>
                  </>
                )}
              </>
            )}
          </div>
        </Html>
      )}
    </>
  );
}
