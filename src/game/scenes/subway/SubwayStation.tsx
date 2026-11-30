import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { runtime, useGame, walkTo } from "../../core/store";
import { useGameMode } from "../../core/gameMode";
import { roomFloor, setRoomSolids } from "../../core/houseRooms";
import { canWalk } from "../../core/world";
import { playerSeat, seatedRootY, sitOn } from "../../core/seats";
import { is } from "../../core/keymap";
import { KeyHint } from "../../ui/KeyHint";
import { exposeQa } from "../../../stage/qa";
import { useStage } from "../../../stage/contract";
import { StaticBatch } from "../../world/StaticBatch";
import { sculptedMaterial } from "../../world/Surface";
import { RigBatch, RigMeshes } from "../../world/character/CharacterRig";
import { createGait, seatPose, stepGait, type Gait } from "../../world/character/locomotion";
import { DEFAULT_PALETTE, type Look, type Palette } from "../../world/character/rig";
import { lookFromPalette } from "../../world/character/wardrobe";
import {
  CAR,
  CARS,
  CAR_SEATS,
  CONCOURSE,
  CYCLE,
  DOORS,
  DOOR_HALF,
  DOOR_MARKS,
  FLOOR,
  GATE_CABINETS,
  GATE_Z,
  LANES,
  PLATFORM_STAIR,
  PROPS,
  STATIONS,
  STATION_ORDER,
  STREET_STAIR,
  T,
  T_CLOSE,
  T_CLOSED,
  T_GONE,
  T_OPEN,
  aboard,
  blankTrain,
  destinations,
  floorAt,
  onPlatform,
  pullIn,
  rideAt,
  rideSeconds,
  solids,
  stopsBetween,
  trainAt,
  trip,
  type StationId,
  type Waypoint,
} from "../../core/subway";
import { DRINK_NAMES, createArt, disposeArt, paintLed, paintStation, type Art, type LedText } from "./subwayArt";
import { buildQuads, signMaterial, type Quad } from "./subwayQuads";
import {
  partBoxes,
  stationGlass,
  stationParts,
  stationQuadsA,
  stationQuadsB,
  trainGlass,
  trainParts,
  trainQuadsA,
} from "./SubwayShell";
import { announce, loadVoices, subwaySound } from "./subwayAudio";
import { useNpcs } from "../../core/npcState";
import type { Script } from "../../core/npcConversation";
import { NpcDialog, registerSpeaker } from "../../ui/NpcConversation";
import { createPortal } from "react-dom";

/**
 * The Line 5 station under the Korea plaza: walk down from the street, tap
 * through the gates, wait on the platform, board and ride a stop or two,
 * and surface somewhere else. The Walker (interior) moves the player; this
 * chunk owns the floors, collision, the train, the commuters, sounds and
 * prompts. Layout and timing: core/subway.ts.
 */

// --- Simulation state (one station at a time) ---------------------------------
type Ride = { t: number; stops: number; from: StationId; dest: StationId; which: number; run: number; said: boolean; fast: number };
const sim = {
  station: "plaza" as StationId,
  surface: "plaza" as StationId,
  rodeTo: null as StationId | null,
  clock: 0,
  shift: 0,
  /** Seconds each lane stays open. */
  open: LANES.map(() => 0),
  flap: LANES.map(() => 0),
  gateMsg: 0,
  tapped: false,
  ride: null as Ride | null,
  rides: 0,
  dest: null as StationId | null,
  train: blankTrain(),
  phase: 0,
  doors: 0,
  onPlatform: false,
  solidsKey: "",
  drink: 0,
  crane: false,
};
const terminal = (here: StationId): StationId => (here === "airport" ? "plaza" : "airport");
const nextStop = (here: StationId): StationId => {
  const i = STATION_ORDER.indexOf(here);
  return here === "airport" ? STATION_ORDER[i - 1] : STATION_ORDER[i + 1];
};
const chosen = () => {
  const d = sim.dest;
  return d && d !== sim.station ? d : nextStop(sim.station);
};
const crossed = (prev: number, now: number, mark: number) =>
  prev <= now ? prev < mark && now >= mark : prev < mark || now >= mark;

// Surfacing: leaving the station puts the player at that stop's street exit.
let wired = false;
function wireSurface() {
  if (wired) return;
  wired = true;
  useGame.subscribe((s, prev) => {
    if (prev.scene !== "subway" || s.scene !== "hub" || s.world !== "korea") return;
    const st = STATIONS[sim.surface];
    const ok = canWalk(st.surface[0], st.surface[1], "korea");
    const [x, z] = ok ? st.surface : STATIONS.plaza.surface;
    runtime.x = x;
    runtime.z = z;
    runtime.heading = ok ? st.face : 0;
    useGame.setState({ save: { ...s.save, position: [x, z] } });
    if (sim.surface === "airport" && sim.rodeTo === "airport" && useGame.getState().earnStamp("korea.subway-airport"))
      useGame.getState().persist();
    sim.rodeTo = null;
  });
}
wireSurface();

// --- Commuters ---------------------------------------------------------------------
type Mode = "walk" | "idle" | "phone" | "sit" | "strap" | "hidden";
type Who = {
  look: Look;
  gait: Gait;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  frame: "station" | "train";
  mode: Mode;
  rest: Mode;
  route: Waypoint[];
  i: number;
  done: (() => void) | null;
  top: number;
  wait: number;
  role: "loop" | "wait" | "ride" | "come";
  /** Sit blend 0 standing .. 1 seated, and the seat it slides onto. */
  blend: number;
  seatX: number | null;
  /** Talk: who they are and what they say. */
  who: number;
  offered: boolean;
};
const OUTFITS: Partial<Palette>[] = [
  { shirt: "#2f3e55", pants: "#2a2a30", hair: "#1d1a18", hasHat: false },
  { shirt: "#c9b28f", pants: "#3a4547", hair: "#2b2320", hasHat: false },
  { shirt: "#7a2f3a", pants: "#24262b", hair: "#1a1716", hasHat: false },
  { shirt: "#e9e4da", pants: "#4b5a6b", hair: "#3e3632", hasHat: false },
  { shirt: "#4c6b5a", pants: "#2f3b4a", hair: "#151313", hasHat: true, hat: "#2f3e55", band: "#2f3e55" },
  { shirt: "#d98f5c", pants: "#2f2f35", hair: "#2a201b", hasHat: false },
  { shirt: "#5b5f8a", pants: "#36322e", hair: "#1d1a18", hasHat: false },
  { shirt: "#9aa6b2", pants: "#2b2d31", hair: "#4a3a30", hasHat: false },
];
const RIDER_SEATS: [number, number][] = [
  [7.85, -6.6],
  [7.85, -10.2],
  [7.85, -16.6],
  [7.85, -19.4],
];
const STRAP: [number, number] = [6.95, -12.2];
/** A door-side seat whose rider offers it to a standing player. */
const OFFER_SEAT: [number, number] = [CAR.inner + 0.32, -9.4];
const STREET_TOP: Waypoint = [0.5, 20.4];
const PLATFORM_EDGE = 5.05;
const laneX = (i: number) => LANES[i].x;
function makeCast(count: number): Who[] {
  return Array.from({ length: count }, (_, i) => ({
    look: lookFromPalette({ ...DEFAULT_PALETTE, ...OUTFITS[i % OUTFITS.length], shoe: "#2b2b2b" } as Palette),
    gait: createGait(31 + i * 7),
    x: 0,
    z: 0,
    yaw: 0,
    vx: 0,
    vz: 0,
    frame: "station",
    mode: "hidden",
    rest: "idle",
    route: [],
    i: 0,
    done: null,
    top: 0.46,
    wait: 0,
    role: "loop",
    blend: 0,
    seatX: null,
    who: i,
    offered: false,
  }));
}
function place(w: Who, frame: Who["frame"], x: number, z: number, yaw: number, mode: Mode) {
  Object.assign(w, { frame, x, z, yaw, mode, rest: mode, route: [], i: 0, done: null, vx: 0, vz: 0, blend: mode === "sit" ? 1 : 0, seatX: mode === "sit" ? x : null });
}
function go(w: Who, route: Waypoint[], rest: Mode, done: (() => void) | null = null) {
  w.route = route;
  w.i = 0;
  w.mode = "walk";
  w.rest = rest;
  w.done = done;
}
/** Cast roles by tier: walker, waiters, riders, someone coming down. */
function seatCast(cast: Who[]) {
  const n = cast.length;
  const roles: Who["role"][] = n >= 8 ? ["loop", "wait", "wait", "ride", "ride", "ride", "ride", "come"] : n >= 5 ? ["loop", "wait", "wait", "ride", "ride"] : ["loop", "wait", "ride"];
  let waiter = 0,
    rider = 0;
  cast.forEach((w, i) => {
    w.role = roles[i];
    if (w.role === "loop") {
      const [x, z] = CONCOURSE_START;
      place(w, "station", x, z, 0, "walk");
      loop(w);
    } else if (w.role === "wait") {
      const [x, z] = DOOR_MARKS[(waiter * 2 + 1) % DOOR_MARKS.length];
      place(w, "station", x - 0.6, z + 0.3, Math.PI / 2, waiter ? "phone" : "idle");
      waiter++;
    } else if (w.role === "ride") {
      if (rider === 0) place(w, "train", OFFER_SEAT[0], OFFER_SEAT[1], Math.PI / 2, "sit");
      else if (rider <= RIDER_SEATS.length - (n >= 8 ? 1 : 0)) {
        const [x, z] = RIDER_SEATS[rider - 1];
        place(w, "train", x, z, -Math.PI / 2, "sit");
      } else place(w, "train", STRAP[0], STRAP[1], -Math.PI / 2, "strap");
      rider++;
    } else place(w, "station", 0, 0, 0, "hidden");
  });
}
const CONCOURSE_START: Waypoint = [-5.6, 14.8];
const LOOP: Waypoint[] = [
  [-5.6, 14.8],
  [-2.4, 12.6],
  [-5.2, 8.6],
  [-0.6, 7.3],
  [2.8, 9.4],
  [2.4, 14.4],
  [-1.0, 15.0],
];
function loop(w: Who) {
  go(w, [...LOOP], "walk", () => loop(w));
}
/** Down from the street, through a gate, down the stairs, to a door mark. */
function comeDown(w: Who, mark: Waypoint, rest: Mode = "idle") {
  const lx = laneX(1);
  place(w, "station", STREET_TOP[0], STREET_TOP[1], Math.PI, "walk");
  go(
    w,
    [[0.5, 15.2], [lx, 7.2], [lx, 4.8], [-3.3, 4.2], [-3.3, 1.9], [-3.3, -4.4], [-1.6, -6.0], [mark[0] - 0.6, mark[1] + 0.3]],
    rest,
    () => {
      w.yaw = Math.PI / 2;
    },
  );
}
/** Off the train, up the stairs, out through a gate to the street. */
function goUp(w: Who, door: number) {
  const lx = laneX(2);
  const fromX = w.x;
  w.frame = "station";
  go(
    w,
    [[Math.min(fromX, 6.4), door], [4.2, door], [-1.6, -6.0], [-3.3, -4.4], [-3.3, 1.9], [-3.3, 4.2], [lx, 4.8], [lx, 7.2], [0.5, 15.2], STREET_TOP],
    "hidden",
  );
}
/** Board through the nearest door, then sit or hold a strap. */
function board(w: Who, seat: [number, number] | null) {
  const door = DOORS.reduce((a, d) => (Math.abs(d - w.z) < Math.abs(a - w.z) ? d : a), DOORS[0]);
  const [sx, sz] = seat ?? STRAP;
  go(w, [[4.4, door], [5.6, door], [6.4, door], [sx - (seat ? 0.55 : 0), sz]], seat ? "sit" : "strap", () => {
    w.frame = "train";
    // Turn, then lower onto the seat (the sit blend slides the last bit).
    w.seatX = seat ? sx : null;
    w.yaw = -Math.PI / 2;
  });
}

// The upper level (concourse and street stair) is cut away while you are down
// on the platform, like other rooms' camera-side walls: split by z.
const UPPER_Z = 1.9;
const upper = (q: { p: readonly number[]; low?: boolean }) => q.p[2] > UPPER_Z && !q.low;
const lower = (q: { p: readonly number[] }) => !upper(q);
const PARTS = stationParts();
const UPPER_PARTS = PARTS.filter(upper);
const LOWER_PARTS = PARTS.filter(lower);

// --- What commuters say (fictional locals; short, bilingual) ---------------------
const say = (text: string, mood: "neutral" | "happy" | "surprised" = "neutral") => ({ text, mood });
const bye = (label = "Have a good trip · 안녕히 가세요") => ({ id: "bye", label, reply: [], end: true });
type Persona = { name: string; script: (here: StationId) => Script };
const PERSONAS: Persona[] = [
  {
    name: "Ji-woo",
    script: (here) => [
      { say: say("안녕하세요! Morning. I take this line every day.", "happy") },
      { say: say(`${STATIONS[here].ko} is the quiet one. Blink and you miss it.`) },
      {
        ask: [
          { id: "where", label: "Where are you headed?", reply: [say("Hangang Pier. Lunch on the grass if the magpies let me.", "happy")] },
          { id: "tip", label: "Any tips for riding?", reply: [say("Stand behind the yellow line, let people off first."), say("And never run for the doors. It's on the poster for a reason.")] },
          bye(),
        ],
      },
      { say: say("다음에 봬요 · See you around!", "happy") },
    ],
  },
  {
    name: "Min-jun",
    script: () => [
      { say: say("잠깐만요… sorry, one second. My group chat is on fire.", "surprised") },
      {
        ask: [
          { id: "chat", label: "What happened?", reply: [say("Someone booked the late show at Seoul Cinema for the wrong night. Again."), say("It was me. Don't tell them.", "happy")] },
          { id: "seoul", label: "What should I see here?", reply: [say("Take the ferry at dusk. They float lanterns on the river.", "happy")] },
          bye("I'll let you get back to it"),
        ],
      },
      { say: say("Okay, back to damage control. 화이팅!", "happy") },
    ],
  },
  {
    name: "Halmeoni",
    script: () => [
      { say: say("아이고, young one. Mind the gap, hm?", "happy") },
      { say: say("I've ridden Line 5 since the tiles were new.") },
      {
        ask: [
          { id: "then", label: "What was it like back then?", reply: [say("Paper tickets, louder brakes, same purple stripe."), say("The trains got quieter. The people didn't.", "happy")] },
          { id: "help", label: "Can I help you with anything?", reply: [say("Such manners! Just keep me company until my stop.", "happy")] },
          bye("Take care · 조심히 가세요"),
        ],
      },
      { say: say("잘 가요 · Off you go, then.") },
    ],
  },
  {
    name: "Seo-yeon",
    script: () => [
      { say: say("Oh, hi! Are you going to the airport too?", "surprised") },
      {
        ask: [
          { id: "fly", label: "Where are you flying?", reply: [say("Home to Stanford for a week. The island with the boathouse."), say("I'm bringing hotteok for everyone. They won't survive the flight.", "happy")] },
          { id: "how", label: "How long to the Airport?", reply: [say("Two stops from the Plaza, one from the Pier. Pick it on the chips by the doors.")] },
          bye("Safe flight · 잘 다녀오세요"),
        ],
      },
      { say: say("Have fun exploring!", "happy") },
    ],
  },
];

// --- The scene ---------------------------------------------------------------------
type Prompt =
  | { kind: "gate"; lane: number }
  | { kind: "sit"; seat: number }
  | { kind: "vend" }
  | { kind: "locker" }
  | { kind: "board" }
  | { kind: "poster"; text: string; at: [number, number, number] }
  | { kind: "talk"; who: number }
  | null;
const PROMPT_LABEL: Record<string, string> = {
  gate: "Tap card · 카드를 대 주세요",
  sit: "Sit · 앉기",
  vend: "Buy a drink · 음료",
  locker: "Open locker · 보관함",
  board: "Read the map · 주변 안내",
  talk: "Say hi · 말 걸기",
};
const free = () => {
  const g = useGame.getState();
  return g.scene === "subway" && !g.paused && !g.traveling && !g.overlayLocked && g.panel === "none" && !useGameMode.getState().active;
};
const notice = (text: string) => useGame.setState({ notice: text });
const POSTERS: { x: number; z: number; text: string; y: number }[] = [
  { x: -2.75, z: 10.8, y: FLOOR.concourse + 1.5, text: "한강 유람선 · The Silver River cruise leaves the pier every 86 seconds. One stop away at Hangang Pier." },
  { x: 2.75, z: 10.8, y: FLOOR.concourse + 1.5, text: "Pine Terraces Golf · six holes above the clouds. Tee off from the Korea golf course." },
  { x: -7.2, z: 11.15, y: FLOOR.concourse + 1.25, text: "닫히는 문에 뛰어들지 마세요 · Do not run for closing doors." },
  { x: -4.4, z: -6.6, y: 1.7, text: "서울 시네마 · Seoul Cinema has a late show tonight, just off the plaza." },
  { x: -4.4, z: -11.1, y: 1.7, text: "분실물 · Lost and found: one straw hat, slightly wind-blown. Ask at the booth." },
  { x: -4.4, z: -15.6, y: 1.7, text: "한강 유람선 · Silver River cruise: lanterns on the water after dark." },
  { x: -4.4, z: -20.1, y: 1.7, text: "Pine Terraces Golf · par 18, the pines are older than the course." },
];

export function SubwayStation() {
  const tier = useStage((s) => s.tier) ?? "high";
  const low = tier === "low";
  const art = useMemo(() => createArt(low), [low]);
  const mats = useMemo(
    () => ({
      A: signMaterial(art.A.texture),
      B: signMaterial(art.B.texture),
      C: signMaterial(art.C.texture),
      glass: signMaterial(art.A.texture, true),
      glow: signMaterial(art.A.texture),
      silver: sculptedMaterial({ color: "#cfd4d8", roughness: 0.42, metalness: 0.35 }),
      pane: new THREE.MeshStandardMaterial({ color: "#d4eef2", transparent: true, opacity: 0.32, roughness: 0.08, metalness: 0.1, depthWrite: false }),
      tunnel: sculptedMaterial({ roughness: 0.9 }),
      light: new THREE.MeshBasicMaterial({ color: "#fff6dc", toneMapped: false }),
      reader: new THREE.MeshBasicMaterial({ toneMapped: false }),
      earth: sculptedMaterial({ color: "#8a8478", roughness: 0.95 }),
    }),
    [art],
  );
  const geo = useMemo(() => {
    const cy = FLOOR.concourse;
    const ledStation: Quad[] = [
      { cell: "board", p: [0, 3.35, PROPS.columns[2][1] + 0.33], w: 1.9, h: 0.48, face: "+z" },
      { cell: "board", p: [0, 3.35, PROPS.columns[3][1] + 0.33], w: 1.9, h: 0.48, face: "+z" },
      ...GATE_CABINETS.map((x): Quad => ({ cell: "gate", p: [x, cy + 0.86, GATE_Z + 0.81], w: 0.28, h: 0.07, face: "+z" })),
    ];
    const ledTrain: Quad[] = [
      ...DOORS.map((d): Quad => ({ cell: "strip", p: [CAR.inner + 0.11, 2.28, d], w: 1.25, h: 0.2, face: "+x" })),
      { cell: "ticker", p: [CAR.inner + 0.115, 2.28, -9.0], w: 0.9, h: 0.13, face: "+x" },
      { cell: "ticker", p: [CAR.inner + 0.115, 2.28, -18.6], w: 0.9, h: 0.13, face: "+x" },
    ];
    const head: Quad[] = [-1, 1].map((s) => ({ cell: "glow", p: [(CAR.inner + CAR.outer) / 2 + s * 1.1, 0.3, CARS[0].z1 + 0.03], w: 0.4, h: 0.4, face: "+z" }));
    const mouth: Quad[] = [{ cell: "mouth", p: [6.7, 0.9, -23.42], w: 3.3, h: 4.0, face: "+z" }];
    const glow: Quad[] = [{ cell: "glow", p: [6.7, 0.5, -23.4], w: 3.0, h: 2.4, face: "+z" }];
    const g = {
      sA: buildQuads(art.A, stationQuadsA().filter(lower)),
      sB: buildQuads(art.B, stationQuadsB().filter(lower)),
      sC: buildQuads(art.C, ledStation.filter(lower)),
      sG: buildQuads(art.A, stationGlass().filter(lower)),
      uA: buildQuads(art.A, stationQuadsA().filter(upper)),
      uB: buildQuads(art.B, stationQuadsB().filter(upper)),
      uC: buildQuads(art.C, ledStation.filter(upper)),
      uG: buildQuads(art.A, stationGlass().filter(upper)),
      tA: buildQuads(art.A, [...trainQuadsA(), ...head]),
      tC: buildQuads(art.C, ledTrain),
      tG: buildQuads(art.A, trainGlass()),
      mouth: buildQuads(art.A, mouth),
      glow: buildQuads(art.A, glow),
      covers: mergeGeometries(
        ([
          [6.85, 1.4, -52, 3.7, 5.6, 57],
        ] as const).map(([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)),
      )!,
      // The near cover (tunnel roof and its camera-side wall under the
      // concourse): sinks out of the way while you are on the platform.
      near: mergeGeometries(
        ([
          [6.85, 3.05, 28, 3.7, 0.3, 64],
          [8.6, 1.0, 28, 0.2, 4.4, 64],
        ] as const).map(([x, y, z, w, h, d]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)),
      )!,
      box: new THREE.BoxGeometry(1, 1, 1),
      plane: new THREE.PlaneGeometry(1, 1),
      esc: new THREE.PlaneGeometry(3.5, Math.hypot(6, 3.2)),
    };
    return g;
  }, [art]);
  const esc = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 64;
    c.height = 64;
    const x = c.getContext("2d")!;
    x.fillStyle = "#4b5056";
    x.fillRect(0, 0, 64, 64);
    x.fillStyle = "#2c3035";
    for (let y = 0; y < 64; y += 8) x.fillRect(0, y, 64, 3);
    x.fillStyle = "#c9cdd2";
    x.fillRect(28, 0, 8, 64);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(2, 14);
    t.colorSpace = THREE.SRGBColorSpace;
    return { texture: t, material: new THREE.MeshBasicMaterial({ map: t }) };
  }, []);
  const cast = useMemo(() => makeCast(tier === "high" ? 8 : tier === "medium" ? 5 : 3), [tier]);
  const crowd = useMemo(() => new RigBatch(cast.map((w) => w.look)), [cast]);

  const stationRef = useRef<THREE.Group>(null),
    trainRef = useRef<THREE.Group>(null),
    coverRef = useRef<THREE.Group>(null),
    nearRef = useRef<THREE.Mesh>(null),
    upperRef = useRef<THREE.Group>(null),
    lampRef = useRef<THREE.InstancedMesh>(null),
    tunnelRef = useRef<THREE.Group>(null),
    screenRef = useRef<THREE.InstancedMesh>(null),
    leafRef = useRef<THREE.InstancedMesh>(null),
    flapRef = useRef<THREE.InstancedMesh>(null),
    readerRef = useRef<THREE.InstancedMesh>(null),
    strapRef = useRef<THREE.InstancedMesh>(null),
    partsRef = useRef<THREE.InstancedMesh>(null),
    barsRef = useRef<THREE.InstancedMesh>(null);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [chips, setChips] = useState<{ door: number; dest: StationId } | null>(null);
  const [riding, setRiding] = useState<{ skip: boolean } | null>(null);
  const led = useRef<LedText & { key: string }>({ board: ["", ""], ticker: "", gate: "", strip: { at: 0, next: 1, blink: false }, key: "" });
  const poll = useRef(0);
  const [shell] = useState(() => (typeof document === "undefined" ? null : document.querySelector<HTMLElement>(".game-shell")));
  const tick = useRef(0);

  // Mount: this station's floors, collision, dress; cleared on leaving.
  useLayoutEffect(() => {
    Object.assign(sim, {
      station: trip.from,
      surface: trip.from,
      clock: 0,
      shift: 18,
      open: LANES.map(() => 0),
      flap: LANES.map(() => 0),
      ride: null,
      dest: null,
      train: trainAt(18),
      phase: 18,
      doors: 0,
      onPlatform: false,
      solidsKey: "",
      gateMsg: 0,
    });
    paintStation(art, sim.station);
    loadVoices();
    roomFloor.at = floorAt;
    runtime.heading = Math.PI;
    seatCast(cast);
    return () => {
      roomFloor.at = null;
      setRoomSolids("subway", null);
      if (playerSeat.seat?.id.startsWith("car-seat")) {
        playerSeat.seat = null;
        playerSeat.stand = null;
      }
      subwaySound.stop();
      trip.from = "plaza";
    };
  }, [art, cast]);
  useEffect(
    () => () => {
      disposeArt(art);
      for (const m of Object.values(mats)) m.dispose();
      for (const g of Object.values(geo)) g.dispose();
      esc.texture.dispose();
      esc.material.dispose();
    },
    [art, mats, geo, esc],
  );
  // Static instance layouts: straps, the tunnel's repeating parts.
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(),
      c = new THREE.Color();
    const reader = readerRef.current;
    if (reader) {
      GATE_CABINETS.forEach((x, i) => {
        m.compose(new THREE.Vector3(x, FLOOR.concourse + 1.06, GATE_Z + 0.55), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(0.18, 0.18, 1));
        reader.setMatrixAt(i, m);
        reader.setColorAt(i, c.set("#e25b4a"));
      });
      reader.instanceMatrix.needsUpdate = true;
      if (reader.instanceColor) reader.instanceColor.needsUpdate = true;
    }
  }, []);

  useLayoutEffect(() => {
    const lamp = lampRef.current;
    if (!lamp) return;
    // Door lamps on the screen-door header, facing the train.
    const m = new THREE.Matrix4(),
      c = new THREE.Color("#3a3530");
    DOORS.forEach((d, k) => {
      m.compose(new THREE.Vector3(PLATFORM_EDGE + 0.04, 2.78, d), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), new THREE.Vector3(0.34, 0.16, 1));
      lamp.setMatrixAt(k, m);
      lamp.setColorAt(k, c);
    });
    lamp.instanceMatrix.needsUpdate = true;
    if (lamp.instanceColor) lamp.instanceColor.needsUpdate = true;
  }, []);
  // Solids follow the state (gates, doors, a train in the platform).
  const syncSolids = () => {
    const paid = runtime.z < GATE_Z - 0.2;
    const open = LANES.map((_, i) => paid || sim.open[i] > 0);
    const train = sim.ride !== null || (sim.train.present && sim.train.offset === 0);
    const doors = train && sim.doors > 0.7;
    const key = `${open.map(Number).join("")}${+train}${+doors}`;
    if (key === sim.solidsKey) return;
    sim.solidsKey = key;
    setRoomSolids("subway", solids({ open, train, doors }));
  };

  // LED text, redrawn only when a line changes (the ticker scrolls).
  const updateLed = (now: number) => {
    const t = sim.train,
      here = STATIONS[sim.station],
      term = STATIONS[terminal(sim.station)],
      dest = STATIONS[chosen()];
    let b0: string, b1: string;
    if (sim.ride) {
      b0 = `${term.ko}행  통과`;
      b1 = "Train passing";
    } else if (!t.present || t.phase >= T_GONE) {
      const s = Math.ceil(t.nextIn);
      b0 = s > 60 ? `${term.ko}행  ${Math.ceil(s / 60)}분 후` : s > 20 ? `${term.ko}행  곧 도착` : `${term.ko}행  전역 출발`;
      b1 = `For ${term.en} · ${s > 60 ? `${Math.ceil(s / 60)} min` : `${s} s`}`;
    } else if (t.phase < T_OPEN) {
      b0 = `${term.ko}행  진입`;
      b1 = "Arriving · stand back";
    } else if (t.phase < T_CLOSE) {
      b0 = `${term.ko}행  탑승`;
      b1 = `Boarding · next ${STATIONS[nextStop(sim.station)].en}`;
    } else if (t.phase < T_CLOSED) {
      b0 = "문이 닫힙니다";
      b1 = "Doors closing";
    } else {
      b0 = `${term.ko}행  출발`;
      b1 = "Departing";
    }
    let ticker: string;
    const ride = sim.ride;
    if (ride) ticker = `이번 역은 ${STATIONS[ride.dest].ko}입니다 · This stop is ${STATIONS[ride.dest].en}`;
    else if (t.present && t.phase >= T_OPEN && t.phase < T_CLOSED) ticker = `${here.ko} · ${here.en}  ›  ${dest.ko} ${dest.en}`;
    else ticker = `5호선 Line 5 · ${here.ko} ${here.en}`;
    const gate = sim.gateMsg > 0 ? "1,250원 · 환승 0" : "교통카드 ▶";
    const at = STATION_ORDER.indexOf(ride ? ride.from : sim.station);
    const next = STATION_ORDER.indexOf(ride ? ride.dest : chosen());
    const blink = Math.floor(now * 2) % 2 === 0;
    const l = led.current;
    const scroll = ticker.length > 22;
    const key = `${b0}|${b1}|${ticker}|${gate}|${at}${next}${blink}|${scroll ? Math.floor(now * 10) : 0}`;
    if (key === l.key) return;
    l.key = key;
    l.board = [b0, b1];
    l.ticker = ticker;
    l.gate = gate;
    l.strip = { at, next, blink };
    paintLed(art, l, now);
  };

  const startRide = () => {
    const from = sim.station,
      dest = chosen();
    sim.ride = { t: 0, stops: Math.max(1, stopsBetween(from, dest)), from, dest, which: 0, run: 0, said: false, fast: 1 };
    sim.surface = dest;
    setRiding({ skip: sim.rides > 0 });
    setChips(null);
    subwaySound.brake();
    announce(`bound-${dest}`, 1.4);
    notice(`이 열차는 ${STATIONS[dest].ko}행 열차입니다 · This train is bound for ${STATIONS[dest].en}.`);
  };
  const endRide = () => {
    const ride = sim.ride!;
    sim.ride = null;
    sim.station = ride.dest;
    sim.surface = ride.dest;
    sim.rodeTo = ride.dest;
    sim.rides++;
    sim.dest = null;
    // The destination's doors open now: the timetable picks up there.
    sim.shift = T_OPEN - 0.05 - sim.clock;
    sim.phase = T_OPEN - 0.1;
    setRiding(null);
    if (useGame.getState().earnStamp("korea.subway")) useGame.getState().persist();
    // New people on this platform.
    cast.forEach((w, i) => {
      if (w.frame !== "station") return;
      if (w.role === "wait") {
        const [x, z] = DOOR_MARKS[(i * 2 + 1) % DOOR_MARKS.length];
        place(w, "station", x - 0.6, z + 0.3, Math.PI / 2, i % 2 ? "phone" : "idle");
      }
    });
  };

  const act = (p: NonNullable<Prompt>) => {
    if (p.kind === "gate") {
      sim.open[p.lane] = 3;
      sim.gateMsg = 3;
      subwaySound.beep();
      if (!sim.tapped) {
        sim.tapped = true;
        notice("1,250원 · 환승 0 — fare paid. Walk through.");
      }
      syncSolids();
    } else if (p.kind === "sit") {
      const s = CAR_SEATS[p.seat];
      sitOn({ id: s.id, label: "Seat", x: CAR.inner + 0.32, z: s.z, top: 0.48, face: Math.PI / 2 }, () => [6.1, s.z]);
      playerSeat.indoor = false;
    } else if (p.kind === "vend") {
      subwaySound.clunk();
      notice(`쿵 — a can of ${DRINK_NAMES[sim.drink++ % DRINK_NAMES.length]} drops out.`);
    } else if (p.kind === "locker") {
      subwaySound.locker();
      notice(sim.crane ? "The locker is empty now." : "Inside the locker: a folded paper crane. Someone left it for you.");
      sim.crane = true;
    } else if (p.kind === "board") notice("Line 5 · 광장 Plaza — 한강나루 Hangang Pier — 공항 Airport. The blue band is the Han River.");
    else if (p.kind === "poster") notice(p.text);
    else if (p.kind === "talk") {
      const w = cast.find((c) => c.who === p.who);
      if (!w) return;
      const id = `commuter-${w.who}`;
      const persona = PERSONAS[w.who % PERSONAS.length];
      const pal = OUTFITS[w.who % OUTFITS.length];
      registerSpeaker({ id, name: persona.name, color: pal.shirt ?? "#556", skin: DEFAULT_PALETTE.skin, hat: !!pal.hasHat, place: "photo", lines: [], route: [] });
      runtime.target = null;
      runtime.path = [];
      useNpcs.setState({ talking: id, line: 0, topic: null, sub: 0, script: persona.script(sim.station), pending: null });
      useGame.setState({ panel: "npc" });
    }
  };
  const latest = useRef({ act, prompt });
  latest.current = { act, prompt };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!is("interact", e.key) || e.repeat || e.isComposing) return;
      if (e.target instanceof HTMLElement && (e.target.matches("input,textarea,select") || e.target.isContentEditable)) return;
      const p = latest.current.prompt;
      if (!p || !free() || useGame.getState().near) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      latest.current.act(p);
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  useEffect(() => {
    exposeQa({
      subway: {
        state: () => ({ ...sim, train: { ...sim.train }, prompt: latest.current.prompt, player: [runtime.x, runtime.z], floor: floorAt(runtime.x, runtime.z) }),
        goto: (x: number, z: number) => {
          runtime.x = x;
          runtime.z = z;
          runtime.target = null;
          runtime.path = [];
        },
        tap: (lane = 2) => act({ kind: "gate", lane }),
        callTrain: () => {
          sim.shift = CYCLE - (sim.clock % CYCLE) + 0.001;
        },
        phase: (ph: number) => {
          sim.shift = ph - sim.clock;
        },
        open: () => {
          sim.shift = T_OPEN + 1.2 - sim.clock;
        },
        board: (dest?: StationId) => {
          if (dest) sim.dest = dest;
          runtime.x = 6.4;
          runtime.z = DOORS[1] - 0.6;
          runtime.target = null;
          runtime.path = [];
        },
        close: () => {
          sim.shift = T_CLOSE - 0.1 - sim.clock;
        },
        seek: (u: number) => {
          if (sim.ride) sim.ride.t = u * rideSeconds(sim.ride.stops);
        },
        station: (id: StationId) => {
          sim.station = id;
          sim.surface = id;
          paintStation(art, id);
        },
        skip: () => {
          if (sim.ride) sim.ride.fast = 8;
        },
      },
    });
  });

  const scratch = useMemo(
    () => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(), e: new THREE.Euler(), up: new THREE.Vector3(0, 1, 0), c: new THREE.Color() }),
    [],
  );

  useFrame((_, delta) => {
    const g = useGame.getState();
    const dt = Math.min(delta, 0.05);
    const live = !g.paused && g.panel === "none";
    const step = live ? dt : 0;
    const { m, q, v, s, e } = scratch;
    sim.clock += step;
    tick.current += step;
    const ride = sim.ride;
    const t = sim.train;
    // --- Timetable (or the ride) ---
    let trainZ = 0,
      stationZ: number | null = 0,
      run = 0,
      speed = 0;
    if (ride) {
      const S = rideSeconds(ride.stops);
      ride.t += step * ride.fast;
      const r = rideAt(ride.t / S, ride.stops);
      stationZ = r.station;
      run = r.run;
      speed = r.speed;
      if (r.which !== ride.which && r.station !== null) {
        ride.which = r.which;
        const mid = STATION_ORDER[1];
        paintStation(art, r.which === 2 ? ride.dest : r.which === 1 ? mid : ride.from);
      }
      // Rail joints every 12 m.
      if (Math.floor(run / 12) !== Math.floor(ride.run / 12) && speed > 1) subwaySound.clack(speed);
      ride.run = run;
      if (!ride.said && ride.t / S > (ride.stops > 1 ? 0.62 : 0.5)) {
        ride.said = true;
        const d = STATIONS[ride.dest];
        if (ride.fast <= 1) announce(`arrive-${ride.dest}`);
        else subwaySound.pa();
        notice(`이번 역은 ${d.ko} · This stop is ${d.en}. Doors on your right.`);
      }
      if (ride.t / S > 0.86 && ride.t / S - (step * ride.fast) / S <= 0.86) subwaySound.brake();
      subwaySound.rumble(0.35 + Math.min(0.6, speed / 40), speed);
      if (r.done) endRide();
      sim.doors = 0;
    } else {
      const prev = sim.phase;
      trainAt(sim.clock + sim.shift, t);
      const p = t.phase;
      sim.phase = p;
      trainZ = t.offset;
      speed = t.speed;
      if (step > 0) {
        if (crossed(prev, p, 0.01)) {
          subwaySound.approach();
          if (sim.onPlatform) {
            announce("approach", 1.5);
            notice("열차가 들어오고 있습니다 · A train is arriving. Please stand back from the doors.");
          }
        }
        if (crossed(prev, p, T.approach - 1.3)) subwaySound.brake();
        if (crossed(prev, p, T_OPEN)) {
          subwaySound.doorChime();
          subwaySound.doorAir();
          onDoorsOpen();
        }
        if (crossed(prev, p, T_CLOSE - 2)) {
          subwaySound.closing();
          if (sim.onPlatform || aboard(runtime.x, runtime.z)) announce("closing", 0.1, false);
        }
        if (crossed(prev, p, T_CLOSE)) {
          subwaySound.doorAir();
          // Someone in a doorway is nudged clear of it.
          if (runtime.x > 4.6 && runtime.x < 5.7 && DOORS.some((d) => Math.abs(runtime.z - d) < DOOR_HALF + 0.2)) {
            runtime.x = runtime.x > CAR.inner ? 5.85 : 4.4;
            runtime.target = null;
            runtime.path = [];
          }
        }
        if (crossed(prev, p, T_CLOSED)) {
          // Whoever made it through the doors is on the train now.
          for (const w of cast) if (w.frame === "station" && w.x > PLATFORM_EDGE) w.frame = "train";
          if (aboard(runtime.x, runtime.z)) startRide();
        }
        if (crossed(prev, p, T_GONE)) onTrainGone();
      }
      const near = Math.max(0, 1 - Math.abs(t.offset) / 60);
      subwaySound.rumble(t.present ? near * (0.25 + Math.min(0.7, t.speed / 25)) : 0, t.speed);
      const target = t.doors;
      sim.doors += (target - sim.doors) * Math.min(1, step * 12);
      if (Math.abs(target - sim.doors) < 0.01) sim.doors = target;
      // A train is never far off once you are on the platform.
      const onP = onPlatform(runtime.x, runtime.z) && floorAt(runtime.x, runtime.z) < 0.5;
      if (onP && !sim.onPlatform) sim.shift = pullIn(sim.clock, sim.shift);
      sim.onPlatform = onP;
    }
    // --- Gates ---
    for (let i = 0; i < LANES.length; i++) {
      if (sim.open[i] > 0) sim.open[i] = Math.max(0, sim.open[i] - step);
      const inLane = Math.abs(runtime.x - LANES[i].x) < LANES[i].half + 0.25;
      if (inLane && runtime.z > GATE_Z - 0.75 && runtime.z < GATE_Z + 0.75 && sim.open[i] > 0) sim.open[i] = Math.max(sim.open[i], 0.6);
      // Leaving is free: the flaps open toward you from the paid side.
      if (inLane && runtime.z < GATE_Z - 0.1 && runtime.z > GATE_Z - 1.6) sim.open[i] = Math.max(sim.open[i], 0.8);
    }
    sim.gateMsg = Math.max(0, sim.gateMsg - step);
    // --- Commuters ---
    stepCast(step);
    // A rider gives up their seat to a player standing beside them, once the
    // train is under way: never in the same breath as "bound for…" (one
    // notice per frame reaches the toasts, and the later one wins).
    if (step > 0 && sim.doors < 0.05 && (sim.ride?.t ?? 0) > 3 && !playerSeat.seat && aboard(runtime.x, runtime.z))
      for (const w of cast)
        if (w.frame === "train" && w.mode === "sit" && w.x < 6 && !w.offered && Math.hypot(runtime.x - w.x, runtime.z - w.z) < 2.8) {
          w.offered = true;
          notice("“여기 앉으세요.” · “Please, take my seat.”");
          go(w, [[6.7, w.z + 1.4]], "strap", () => {
            w.yaw = -Math.PI / 2;
          });
        }
    syncSolids();
    // --- Draw: groups ---
    const station = stationRef.current,
      train = trainRef.current;
    if (station) {
      station.visible = stationZ !== null;
      station.position.z = stationZ ?? 0;
    }
    if (coverRef.current) coverRef.current.visible = !ride;
    // Down on the platform the near cover sinks into the trench (a cut-away
    // like other rooms' camera-side walls); a train leaving under it is then
    // hidden once it has run past the stairs.
    const low = floorAt(runtime.x, runtime.z) < 1.6 && runtime.z < CONCOURSE.z0;
    const near = nearRef.current;
    if (near) near.position.y += ((low ? -4.6 : 0) - near.position.y) * Math.min(1, step * 6 || (live ? 0 : 1));
    const sunk = !!near && near.position.y < -2;
    // The whole upper level sinks away while you are well out on the
    // platform (hysteresis so it never flickers at the stair foot).
    const up = upperRef.current;
    if (up) {
      const out = floorAt(runtime.x, runtime.z) < 0.3 && runtime.z < (up.userData.cut ? -3.6 : -5.2);
      up.userData.cut = out && !ride;
      const target = up.userData.cut ? -6 : 0;
      up.position.y += (target - up.position.y) * Math.min(1, step * 7 || (live ? 0 : 1));
      up.visible = up.position.y > -5.5;
    }
    if (train) {
      train.position.z = trainZ;
      train.visible = ride !== null || !(sunk && trainZ > 22);
      const sway = ride ? Math.sin(tick.current * 1.7) * 0.009 * Math.min(1, speed / 15) : 0;
      train.rotation.z = sway;
      train.position.y = ride ? Math.sin(tick.current * 9.1) * 0.006 * Math.min(1, speed / 20) : 0;
    }
    // Headlight glow down the tunnel as a train comes in.
    mats.glow.color.setScalar(!ride && t.present && t.phase < T.approach ? Math.min(1, 1.2 - Math.abs(t.offset) / 46) : 0.05);
    // Escalator treads.
    esc.texture.offset.y = (esc.texture.offset.y + step * 0.6) % 1;
    // Screen doors, train doors, flaps.
    const open = sim.doors;
    const screen = screenRef.current,
      leaf = leafRef.current;
    if (screen && leaf) {
      let k = 0;
      for (const d of DOORS)
        for (const side of [-1, 1]) {
          const slide = side * (DOOR_HALF / 2 + open * (DOOR_HALF - 0.04));
          m.compose(v.set(5.035, 1.12, d + slide), q.identity(), s.set(0.05, 2.1, DOOR_HALF - 0.02));
          screen.setMatrixAt(k, m);
          m.compose(v.set(CAR.inner + 0.04, 1.06, d + slide), q.identity(), s.set(0.07, 2.04, DOOR_HALF - 0.02));
          leaf.setMatrixAt(k++, m);
        }
      screen.instanceMatrix.needsUpdate = true;
      leaf.instanceMatrix.needsUpdate = true;
    }
    const flaps = flapRef.current;
    if (flaps) {
      let k = 0;
      LANES.forEach((lane, i) => {
        const target = sim.open[i] > 0 || runtime.z < GATE_Z - 0.2 ? 1 : 0;
        sim.flap[i] += Math.sign(target - sim.flap[i]) * Math.min(Math.abs(target - sim.flap[i]), step / 0.25);
        const a = sim.flap[i] * (Math.PI / 2) * 0.95;
        for (const side of [-1, 1]) {
          const hx = lane.x + side * lane.half;
          const len = lane.half - 0.03;
          // Hinged at the cabinet; swings back toward the paid side.
          const ang = -side * a;
          q.setFromAxisAngle(scratch.up, ang);
          v.set(-side * len / 2, 0, 0).applyQuaternion(q);
          m.compose(v.set(hx + v.x, FLOOR.concourse + 0.78, GATE_Z + v.z), q, s.set(len, 0.42, 0.03));
          flaps.setMatrixAt(k++, m);
        }
      });
      flaps.instanceMatrix.needsUpdate = true;
    }
    const reader = readerRef.current;
    if (reader) {
      GATE_CABINETS.forEach((_, i) => {
        const lane = Math.min(i, LANES.length - 1);
        const on = sim.open[lane] > 0 || (i > 0 && sim.open[i - 1] > 0);
        reader.setColorAt(i, scratch.c.set(on ? "#53e07a" : "#e25b4a"));
      });
      // Door lamps blink amber while the doors move or are about to close.
      const ph = sim.train.phase;
      const warn = !ride && sim.train.present && ((sim.doors > 0.02 && sim.doors < 0.98) || (ph > T_CLOSE - 2 && ph < T_CLOSED));
      const lit = warn && Math.floor(tick.current * 6) % 2 === 0;
      const lamp = lampRef.current;
      if (lamp) {
        for (let k = 0; k < DOORS.length; k++) lamp.setColorAt(k, scratch.c.set(lit ? "#ffa630" : warn ? "#7a4a18" : "#3a3530"));
        if (lamp.instanceColor) lamp.instanceColor.needsUpdate = true;
      }
      if (reader.instanceColor) reader.instanceColor.needsUpdate = true;
    }
    // Straps hang from the rails and swing with the ride.
    const straps = strapRef.current;
    if (straps) {
      let k = 0;
      const swing = ride ? Math.sin(tick.current * 2.1) * 0.12 * Math.min(1, speed / 12) : Math.sin(tick.current * 1.3) * 0.015;
      for (const { z0, z1 } of CARS)
        for (const x of [CAR.inner + 0.62, CAR.outer - 0.62])
          for (let z = z0 + 0.9; z < z1 - 0.6; z += 0.75) {
            e.set(swing + Math.sin(z * 3) * 0.02, 0, 0);
            q.setFromEuler(e);
            v.set(0, -0.22, 0).applyQuaternion(q);
            m.compose(v.set(x + v.x, 2.0 + v.y, z + v.z), q, s.set(0.035, 0.44, 0.09));
            straps.setMatrixAt(k++, m);
          }
      straps.count = k;
      straps.instanceMatrix.needsUpdate = true;
    }
    // The tunnel runs past while riding (6 m panels, lights every 12 m).
    const tunnel = tunnelRef.current,
      parts = partsRef.current,
      bars = barsRef.current;
    if (tunnel && parts && bars) {
      // Always "visible" so the room's prewarm compiles it under the veil;
      // no instances are drawn until a ride.
      if (!ride && parts.count) {
        parts.count = 0;
        bars.count = 0;
      }
      if (ride) {
        let k = 0,
          l = 0;
        const off = -(run % 12);
        for (let i = -2; i < 9; i++) {
          const zc = -24 + i * 6 + (off % 6) + 6;
          // Walls give way wherever the station is drawn; the track bed only
          // where the station's own track (z -26..23 in its frame) fully
          // covers the segment, so the two always overlap and never leave a
          // hole. Segments are 6.1 m on a 6 m pitch (overlapping seams); the
          // tunnel floor sits a centimetre under the station's.
          const wallHide = stationZ !== null && zc > stationZ - 26 && zc < stationZ + 26;
          const trackHide = stationZ !== null && zc - 3.05 >= stationZ - 26 && zc + 3.05 <= stationZ + 23;
          let sc = wallHide ? 0 : 1;
          const put = (x: number, y: number, z: number, w: number, h: number, d: number, color: string) => {
            m.compose(v.set(x, y, z), q.identity(), s.set(w * sc, h * sc, d * sc));
            parts.setMatrixAt(k, m);
            parts.setColorAt(k++, scratch.c.set(color));
          };
          put(4.55, 1.3, zc, 0.3, 5.2, 6.1, "#6d6a64");
          put(4.72, 2.2, zc, 0.06, 0.08, 6.1, "#30343a");
          put(4.72, 1.9, zc, 0.06, 0.08, 6.1, "#30343a");
          put(8.65, -0.5, zc, 0.3, 1.8, 6.1, "#4a4640");
          // Earth beside the tunnel on the camera side (no view of the void).
          put(12.6, -0.6, zc, 7.6, 1.8, 6.1, "#4a4640");
          sc = trackHide ? 0 : 1;
          put(6.65, -1.36, zc, 4.3, 0.1, 6.1, "#2f2f31");
          for (const zz of [-2.4, -1.6, -0.8, 0, 0.8, 1.6, 2.4]) put(6.7, -1.27, zc + zz, 2.3, 0.08, 0.22, "#5b534b");
          for (const dx of [-0.75, 0.75]) put(6.7 + dx, -1.18, zc, 0.08, 0.14, 6.1, "#9a9ca0");
          put(7.82, -1.2, zc, 0.1, 0.1, 6.1, "#6f6a5a");
          sc = wallHide ? 0 : 1;
          put(4.74, 0.7, zc + 2.6, 0.08, 0.6, 0.2, "#8d9499");
          const lz = -24 + i * 12 + off + 12;
          const lh = stationZ !== null && lz > stationZ - 26 && lz < stationZ + 26;
          m.compose(v.set(4.72, 3.3, lz), q.setFromEuler(e.set(0, Math.PI / 2, 0)), s.set(lh ? 0 : 2.4, lh ? 0 : 0.14, 1));
          if (l < bars.instanceMatrix.count) bars.setMatrixAt(l++, m);
        }
        parts.count = k;
        bars.count = l;
        parts.instanceMatrix.needsUpdate = true;
        if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
        bars.instanceMatrix.needsUpdate = true;
      }
    }
    // Commuters into the crowd batch.
    let n = 0;
    for (const w of cast) {
      if (w.mode === "hidden") continue;
      const frameZ = w.frame === "train" ? trainZ : stationZ;
      if (frameZ === null || (w.frame === "train" && !ride && !t.present)) continue;
      const pose = stepGait(w.gait, step, w.vx / 0.65, w.vz / 0.65, w.yaw, { still: w.mode !== "walk" });
      let y = 0.18 + (w.frame === "train" ? CAR.floor : floorAt(w.x, w.z));
      let x = w.x;
      if (w.blend > 0) {
        seatPose(pose, w.blend);
        y += (seatedRootY(w.top) - y) * w.blend;
        if (w.seatX !== null) x += (w.seatX - w.x) * w.blend;
      }
      if (w.mode === "phone") {
        pose.armR = 1.25;
        pose.elbowR = 1.9;
        pose.headPitch = 0.35;
      } else if (w.mode === "strap") {
        pose.armR = 2.9;
        pose.elbowR = 0.25;
      }
      q.setFromAxisAngle(scratch.up, w.yaw);
      m.compose(v.set(x, y + (w.frame === "train" && train ? train.position.y : 0), w.z + frameZ), q, s.setScalar(0.65));
      crowd.write(n++, pose, m, w.look);
    }
    crowd.commit(n);
    // --- Prompts and HUD (a few times a second) ---
    poll.current += dt;
    if (poll.current < 0.15) return;
    poll.current = 0;
    subwaySound.startTone();
    updateLed(tick.current);
    setPrompt((old) => {
      const next = findPrompt();
      return JSON.stringify(old) === JSON.stringify(next) ? old : next;
    });
    const showChips = !ride && !playerSeat.seat && t.present && t.phase >= T_OPEN && t.phase < T_CLOSE - 0.5 && (onPlatform(runtime.x, runtime.z) || aboard(runtime.x, runtime.z));
    setChips((old) => {
      if (!showChips) return null;
      const door = DOORS.reduce((a, d) => (Math.abs(d - runtime.z) < Math.abs(a - runtime.z) ? d : a), DOORS[0]);
      const dest = chosen();
      return old && old.door === door && old.dest === dest ? old : { door, dest };
    });
  });

  function onDoorsOpen() {
    // The car's riders: one gets off here; the waiters get on.
    let alighted = false;
    let seat = 0;
    for (const w of cast) {
      if (w.frame === "train" && w.role === "ride" && !alighted && w.mode !== "walk" && !(w.mode === "sit" && w.x < 6)) {
        alighted = true;
        const door = DOORS.reduce((a, d) => (Math.abs(d - w.z) < Math.abs(a - w.z) ? d : a), DOORS[0]);
        w.mode = "walk";
        goUp(w, door);
        w.role = "come";
        continue;
      }
      if (w.frame === "station" && (w.role === "wait" || w.role === "come") && w.mode !== "hidden" && w.mode !== "walk" && w.x > 2) {
        const free = RIDER_SEATS.find(([, z]) => !cast.some((o) => o.frame === "train" && o.mode === "sit" && Math.abs(o.z - z) < 0.3));
        board(w, seat++ === 0 && free ? free : null);
        w.role = "ride";
      }
    }
  }
  function onTrainGone() {
    // The next train brings new riders; new people come down from the street.
    let came = 0;
    const riders = cast.filter((w) => w.frame === "train");
    const seated = new Set<number>();
    riders.forEach((w, i) => {
      if (i === 0) {
        place(w, "train", OFFER_SEAT[0], OFFER_SEAT[1], Math.PI / 2, "sit");
        w.role = "ride";
        w.offered = false;
      } else if (i < Math.max(1, cast.length >= 8 ? 3 : 2)) {
        const at = RIDER_SEATS.findIndex((_, k) => !seated.has(k));
        seated.add(at);
        place(w, "train", RIDER_SEATS[at][0], RIDER_SEATS[at][1], -Math.PI / 2, "sit");
        w.role = "ride";
      } else {
        w.role = "come";
        place(w, "station", 0, 0, 0, "hidden");
        w.wait = 2 + came++ * 7;
      }
    });
    for (const w of cast) if (w.role === "come" && w.mode === "hidden" && w.wait <= 0) w.wait = 2 + came++ * 7;
  }
  function stepCast(dt: number) {
    if (dt <= 0) {
      for (const w of cast) w.vx = w.vz = 0;
      return;
    }
    let marks = 0;
    for (const w of cast) {
      if (w.mode === "hidden") {
        if (w.role === "come" && w.wait > 0 && !sim.ride) {
          w.wait -= dt;
          if (w.wait <= 0) {
            const mark = DOOR_MARKS[(marks++ * 2 + 2) % DOOR_MARKS.length];
            comeDown(w, mark);
            w.role = "wait";
          }
        }
        continue;
      }
      // Lower onto a seat, or get up from one before walking off.
      const sitting = w.mode === "sit" && w.seatX !== null;
      w.blend += ((sitting ? 1 : 0) - w.blend) * Math.min(1, dt * 5);
      if (!sitting && w.blend < 0.04) {
        w.blend = 0;
        w.seatX = null;
      }
      if (useNpcs.getState().talking === `commuter-${w.who}`) {
        // In conversation: stop and face the player.
        w.vx = w.vz = 0;
        if (w.mode === "walk" || w.mode === "idle" || w.mode === "phone") w.yaw = Math.atan2(runtime.x - w.x, runtime.z - w.z);
        continue;
      }
      if (w.mode !== "walk" || w.blend > 0.05) {
        w.vx = w.vz = 0;
        continue;
      }
      const target = w.route[w.i];
      if (!target) {
        w.mode = w.rest;
        w.vx = w.vz = 0;
        const done = w.done;
        w.done = null;
        done?.();
        continue;
      }
      const dx = target[0] - w.x,
        dz = target[1] - w.z,
        dist = Math.hypot(dx, dz);
      // Pause for the player (station frame only, same floor).
      const px = runtime.x - w.x,
        pz = runtime.z - (w.frame === "station" ? w.z : w.z);
      const blocked = Math.hypot(px, pz) < 0.9 && px * dx + pz * dz > 0;
      // Opening a gate on the way through.
      for (let i = 0; i < LANES.length; i++)
        if (Math.abs(w.x - LANES[i].x) < 0.5 && Math.abs(w.z - GATE_Z) < 1.3 && Math.abs(target[0] - LANES[i].x) < 0.5) sim.open[i] = Math.max(sim.open[i], 1.2);
      const speed = blocked ? 0 : 1.25;
      if (dist < 0.05) {
        w.i++;
        continue;
      }
      const stepLen = Math.min(dist, speed * dt);
      w.vx = (dx / dist) * (stepLen / dt);
      w.vz = (dz / dist) * (stepLen / dt);
      w.x += (dx / dist) * stepLen;
      w.z += (dz / dist) * stepLen;
      if (stepLen > 0) {
        const want = Math.atan2(dx, dz);
        let diff = want - w.yaw;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        w.yaw += diff * Math.min(1, dt * 8);
      }
    }
  }

  function findPrompt(): Prompt {
    const g = useGame.getState();
    if (!free() || g.near) return null;
    const x = runtime.x,
      z = runtime.z;
    // Someone to talk to (seated next to you counts).
    const docked = sim.ride !== null || (sim.train.present && sim.train.offset === 0);
    let talk = -1,
      td = playerSeat.seat ? 1.6 : 1.25;
    for (const w of cast) {
      if (w.mode === "hidden" || (w.frame === "station" && sim.ride) || (w.frame === "train" && !docked)) continue;
      const d = Math.hypot(w.x - x, w.z - z);
      if (d < td) {
        td = d;
        talk = w.who;
      }
    }
    if (talk >= 0) return { kind: "talk", who: talk };
    if (sim.ride || playerSeat.seat) return null;
    if (aboard(x, z)) {
      if (x > 6.7) return null;
      let best = -1,
        bd = 0.6;
      CAR_SEATS.forEach((s, i) => {
        // Taken: a rider sits on the door-side bench there.
        if (cast.some((w) => w.frame === "train" && w.mode === "sit" && w.x < 6 && Math.abs(w.z - s.z) < 0.45)) return;
        const d = Math.abs(s.z - z);
        if (d < bd) {
          bd = d;
          best = i;
        }
      });
      return best >= 0 ? { kind: "sit", seat: best } : null;
    }
    if (z > GATE_Z + 0.2 && z < GATE_Z + 1.9)
      for (let i = 0; i < LANES.length; i++) if (Math.abs(x - LANES[i].x) < LANES[i].half + 0.3 && sim.open[i] <= 0) return { kind: "gate", lane: i };
    if (z > CONCOURSE.z0 && x < -6.5) {
      if (PROPS.vending.some((v) => Math.abs(z - v.z) < 0.55)) return { kind: "vend" };
      if (z > PROPS.lockers.z0 && z < PROPS.lockers.z1) return { kind: "locker" };
      if (Math.abs(z - 7.15) < 0.75) return { kind: "board" };
    }
    for (const p of POSTERS) if (Math.hypot(x - p.x, z - p.z) < 0.9) return { kind: "poster", text: p.text, at: [p.x, p.y + 0.9, p.z] };
    return null;
  }
  const promptAt = (p: NonNullable<Prompt>): [number, number, number] => {
    const y = floorAt(runtime.x, runtime.z);
    if (p.kind === "gate") return [LANES[p.lane].x, FLOOR.concourse + 1.7, GATE_Z + 0.6];
    if (p.kind === "sit") return [CAR.inner + 0.4, 1.4, CAR_SEATS[p.seat].z];
    if (p.kind === "poster") return p.at;
    if (p.kind === "talk") {
      const w = cast.find((c) => c.who === p.who);
      return w ? [w.x, (w.frame === "train" ? 0 : floorAt(w.x, w.z)) + 1.75, w.z] : [runtime.x, 2, runtime.z];
    }
    return [-7.4, y + 2.4, runtime.z];
  };

  // Tap-to-walk on the upper floors (the room's own plane is at y 0.2).
  const tapWalk = (event: ThreeEvent<PointerEvent>) => {
    const s = useGame.getState();
    if (useGameMode.getState().active || s.paused || s.traveling || s.overlayLocked || s.panel !== "none" || sim.ride) return;
    event.stopPropagation();
    walkTo(event.point.x, event.point.z);
  };
  const slope = (z0: number, y0: number, z1: number, y1: number) => -Math.atan2(y1 - y0, z1 - z0);
  const invisible = useMemo(() => new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), []);
  useEffect(() => () => invisible.dispose(), [invisible]);
  const SZ = STREET_STAIR,
    PS = PLATFORM_STAIR;

  const strapCount = CARS.reduce((sum, { z0, z1 }) => sum + 2 * Math.ceil((z1 - 0.6 - (z0 + 0.9)) / 0.75), 0);
  return (
    <group name="subway-station">
      <group ref={stationRef}>
        <StaticBatch id="interior-korea-subway" moving>{partBoxes(LOWER_PARTS)}</StaticBatch>
        <mesh geometry={geo.sA} material={mats.A} />
        <mesh geometry={geo.sB} material={mats.B} />
        <mesh geometry={geo.sC} material={mats.C} />
        <mesh geometry={geo.sG} material={mats.glass} renderOrder={2} />
        <instancedMesh ref={lampRef} args={[geo.plane, mats.reader, DOORS.length]} frustumCulled={false} />
        <group ref={upperRef}>
        <StaticBatch id="interior-korea-subway-upper" moving>{partBoxes(UPPER_PARTS)}</StaticBatch>
        <mesh geometry={geo.uA} material={mats.A} />
        <mesh geometry={geo.uB} material={mats.B} />
        <mesh geometry={geo.uC} material={mats.C} />
        <mesh geometry={geo.uG} material={mats.glass} renderOrder={2} />
        <mesh geometry={geo.esc} material={esc.material} position={[0, FLOOR.concourse / 2 + 0.02, (PS.z0 + PS.z1) / 2]} rotation={[-Math.PI / 2 - Math.atan2(3.2, 6), 0, 0]} />
        <instancedMesh ref={flapRef} args={[geo.box, mats.pane, LANES.length * 2]} frustumCulled={false} renderOrder={2} />
        <instancedMesh ref={readerRef} args={[geo.plane, mats.reader, GATE_CABINETS.length]} frustumCulled={false} />
        {/* Tap planes for the upper floors and the stairs. */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.65, FLOOR.concourse + 0.02, (CONCOURSE.z0 + CONCOURSE.z1) / 2]} material={invisible} onPointerDown={tapWalk}>
          <planeGeometry args={[13.3, CONCOURSE.z1 - CONCOURSE.z0]} />
        </mesh>
        <mesh rotation={[slope(SZ.z0, FLOOR.concourse, SZ.z1, FLOOR.street) - Math.PI / 2, 0, 0]} position={[0, (FLOOR.concourse + FLOOR.street) / 2 + 0.05, (SZ.z0 + SZ.z1) / 2]} material={invisible} onPointerDown={tapWalk}>
          <planeGeometry args={[3.4, Math.hypot(SZ.z1 - SZ.z0, FLOOR.street - FLOOR.concourse)]} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR.street + 0.02, (SZ.z1 + 22) / 2]} material={invisible} onPointerDown={tapWalk}>
          <planeGeometry args={[3.4, 22 - SZ.z1]} />
        </mesh>
        </group>
        <instancedMesh ref={screenRef} args={[geo.box, mats.pane, DOORS.length * 2]} frustumCulled={false} renderOrder={2} />
        {[-1, 1].map((sgn) => (
          <mesh key={sgn} rotation={[slope(PS.z0, 0, PS.z1, FLOOR.concourse) - Math.PI / 2, 0, 0]} position={[(sgn * (PS.x0 + PS.x1)) / 2, FLOOR.concourse / 2 + 0.05, (PS.z0 + PS.z1) / 2]} material={invisible} onPointerDown={tapWalk}>
            <planeGeometry args={[PS.x1 - PS.x0, Math.hypot(PS.z1 - PS.z0, FLOOR.concourse)]} />
          </mesh>
        ))}
      </group>
      {/* Tunnel covers: hide a train under the concourse and in the far tunnel. */}
      <group ref={coverRef}>
        <mesh geometry={geo.covers} material={mats.earth} />
        <mesh ref={nearRef} geometry={geo.near} material={mats.earth} />
        <mesh geometry={geo.mouth} material={mats.A} />
        <mesh geometry={geo.glow} material={mats.glow} />
      </group>
      <group ref={trainRef}>
        <StaticBatch id="subway-train" moving>{partBoxes(trainParts())}</StaticBatch>
        <mesh geometry={geo.tA} material={mats.A} />
        <mesh geometry={geo.tC} material={mats.C} />
        <mesh geometry={geo.tG} material={mats.glass} renderOrder={2} />
        <instancedMesh ref={leafRef} args={[geo.box, mats.silver, DOORS.length * 2]} frustumCulled={false} />
        <instancedMesh ref={strapRef} args={[geo.box, mats.silver, strapCount]} frustumCulled={false} />
      </group>
      <group ref={tunnelRef}>
        <instancedMesh ref={partsRef} args={[geo.box, mats.tunnel, 11 * 18]} frustumCulled={false} />
        <instancedMesh ref={barsRef} args={[geo.plane, mats.light, 11]} frustumCulled={false} />
      </group>
      <RigMeshes batch={crowd} />
      <Html>{shell ? createPortal(<NpcDialog />, shell) : null}</Html>
      {prompt && (
        <Html position={promptAt(prompt)} center zIndexRange={[19, 0]}>
          <button type="button" className="side-quest-action" onPointerDown={(e) => e.stopPropagation()} onClick={() => act(prompt)}>
            {prompt.kind === "poster" ? "Read · 읽기" : PROMPT_LABEL[prompt.kind]}
            <KeyHint action="interact" />
          </button>
        </Html>
      )}
      {chips && (
        <Html
          position={[4.4, 2.9, chips.door]}
          center
          zIndexRange={[19, 0]}
          // Phones: a bottom sheet above the dock and stick, off the car and doors.
          calculatePosition={(el, camera, size) => {
            if (size.width < 700) return [size.width / 2, size.height - 190];
            const v = new THREE.Vector3().setFromMatrixPosition(el.matrixWorld).project(camera);
            return [((v.x + 1) / 2) * size.width, ((1 - v.y) / 2) * size.height];
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "center", pointerEvents: "auto" }} onPointerDown={(e) => e.stopPropagation()}>
            <div style={{ font: "600 12px/1.2 var(--font-ui, system-ui)", color: "#fff", background: "rgba(32,48,79,0.92)", padding: "4px 10px", borderRadius: 999, whiteSpace: "nowrap" }}>
              Ride to · 어디로 가세요?
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {destinations(sim.station).map((d) => {
                const st = STATIONS[d];
                const n = stopsBetween(sim.station, d);
                const on = chips.dest === d;
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      sim.dest = d;
                      setChips({ door: chips.door, dest: d });
                    }}
                    style={{
                      font: "700 13px/1.15 var(--font-ui, system-ui)",
                      minHeight: 44,
                      padding: "6px 12px",
                      borderRadius: 12,
                      border: on ? "2px solid #fff" : "2px solid transparent",
                      background: on ? "#8a5cb8" : "rgba(255,255,255,0.92)",
                      color: on ? "#fff" : "#2a2342",
                      boxShadow: "0 4px 14px rgba(0,0,0,0.25)",
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {st.ko} {st.en}
                    <span style={{ display: "block", fontWeight: 500, fontSize: 11, opacity: 0.85 }}>
                      {n} stop{n > 1 ? "s" : ""}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </Html>
      )}
      {riding?.skip && (
        <Html position={[6.6, 2.7, -9]} center zIndexRange={[19, 0]}>
          <button
            type="button"
            className="side-quest-action"
            style={{ opacity: 0.85 }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              const r = sim.ride;
              if (!r) return;
              const left = rideSeconds(r.stops) - r.t;
              r.fast = Math.max(1, left / 2);
              setRiding({ skip: false });
            }}
          >
            Skip ride ›
          </button>
        </Html>
      )}
    </group>
  );
}
export type { Art };
