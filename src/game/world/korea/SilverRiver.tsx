import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sound } from "../../core/sound";
import { runtime } from "../../core/store";
import { cue } from "../../core/audio/cues";
import { RIBBON_HALF, RIBBON_SPAN, RIVER_Y } from "../../core/hanRiver";
import {
  ARCH_AT,
  DECK_Y,
  LANTERN_SPAN,
  silverRiverSet,
  type SetBlock,
  type SilverSet,
} from "../../core/silverRiver";
import { cloudLikeMaterial, cloudTexture } from "../env/Clouds";
import { useEnvTier } from "../env/tier";
import { cruise, countLantern, earnSilverRiver, reducedMotion, ribbonAt, riverLifeGeometry, riverLifeMaterial, showRibbon } from "./HanRiverLife";

/**
 * The Silver River (은하수): the set the ferry sails through once it has left
 * the map. Loaded when a rider boards, shown only while the cruise runs.
 * Five draws on programs that are already linked: boxes and cylinders on the
 * river life's instanced material, and three sprite layers (lights, window
 * walls, cloud) on the cloud material's program with their own textures.
 * (The ribbon itself is HanRiverLife's: its first stretch always shows.) Every moving piece
 * rewrites its instance matrix from module-owned scratch: no allocation per
 * frame.
 */

const POOL = 24;
const SPARKS = 48;
const HEADLIGHTS = 6;
const JETS = 40;
const noRaycast = () => undefined;
const smooth = (t: number) => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

// --- Textures and materials (made on first mount, kept for good) ---------
function canvasTexture(w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.name = name;
  return texture;
}
type Kit = { glow: THREE.MeshBasicMaterial; pane: THREE.MeshBasicMaterial; cloud: THREE.MeshBasicMaterial; plane: THREE.PlaneGeometry };
let kit: Kit | null = null;
function makeKit(): Kit {
  if (kit) return kit;
  // Same parameters as the cloud billboards: the same program. Only the map
  // and the blend differ.
  const sprite = (map: THREE.Texture, additive: boolean) => {
    const material = cloudLikeMaterial();
    material.map = map;
    material.opacity = 1;
    if (additive) material.blending = THREE.AdditiveBlending;
    return material;
  };
  const dot = canvasTexture(
    64,
    64,
    (g) => {
      const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      fade.addColorStop(0, "rgba(255,255,255,1)");
      fade.addColorStop(0.18, "rgba(255,255,255,0.85)");
      fade.addColorStop(0.45, "rgba(255,255,255,0.22)");
      fade.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = fade;
      g.fillRect(0, 0, 64, 64);
    },
    "silver-river-dot",
  );
  const windows = canvasTexture(
    32,
    64,
    (g) => {
      // A wall of windows: most lit, some dark, a few bright.
      let seed = 7;
      const rand = () => ((seed = (seed * 16807) % 2147483647) & 0xffff) / 0xffff;
      for (let row = 0; row < 12; row++)
        for (let col = 0; col < 4; col++) {
          const lit = rand();
          if (lit < 0.3) continue;
          g.fillStyle = `rgba(255,255,255,${lit > 0.86 ? 1 : 0.35 + lit * 0.4})`;
          g.fillRect(2 + col * 8, 2 + row * 5.2, 5, 3);
        }
    },
    "silver-river-windows",
  );
  windows.magFilter = THREE.NearestFilter;
  kit = {
    glow: sprite(dot, true),
    pane: sprite(windows, true),
    cloud: sprite(cloudTexture(), false),
    plane: new THREE.PlaneGeometry(1, 1),
  };
  return kit;
}

// --- Scratch --------------------------------------------------------------
const mat = new THREE.Matrix4(),
  quat = new THREE.Quaternion(),
  pos = new THREE.Vector3(),
  scl = new THREE.Vector3(),
  dir = new THREE.Vector3(),
  right = new THREE.Vector3(),
  upward = new THREE.Vector3(),
  back = new THREE.Vector3(),
  color = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);

function putBox(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number) {
  mat.compose(pos.set(x, y, z), quat.setFromAxisAngle(UP, ry), scl.set(sx, sy, sz));
  mesh.setMatrixAt(i, mat);
}
function putBlock(mesh: THREE.InstancedMesh, i: number, { p, s, ry, c }: SetBlock) {
  putBox(mesh, i, p[0], p[1], p[2], s[0], s[1], s[2], ry);
  mesh.setColorAt(i, color.set(c));
}
/** A camera-facing quad (the frame's `right`/`upward`/`back`). */
function putSprite(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, w: number, h = w) {
  const e = mesh.instanceMatrix.array,
    o = i * 16;
  e[o] = right.x * w;
  e[o + 1] = right.y * w;
  e[o + 2] = right.z * w;
  e[o + 4] = upward.x * h;
  e[o + 5] = upward.y * h;
  e[o + 6] = upward.z * h;
  e[o + 8] = back.x;
  e[o + 9] = back.y;
  e[o + 10] = back.z;
  e[o + 12] = x;
  e[o + 13] = y;
  e[o + 14] = z;
  e[o + 15] = 1;
}
function putColor(mesh: THREE.InstancedMesh, i: number, c: THREE.Color) {
  const e = mesh.instanceColor!.array,
    o = i * 3;
  e[o] = c.r;
  e[o + 1] = c.g;
  e[o + 2] = c.b;
}

/** Evenly spread directions for a firework's sparks. */
const SPARK_DIRS = Array.from({ length: SPARKS }, (_, k) => {
  const y = 1 - ((k + 0.5) / SPARKS) * 2,
    r = Math.sqrt(1 - y * y),
    a = k * 2.39996;
  return [Math.cos(a) * r, y, Math.sin(a) * r] as const;
});

/** Where each kind of instance starts in its mesh. */
function plan(set: SilverSet) {
  const box = { beams: set.blocks.length, lotus: 0, pool: 0, magpies: 0, count: 0 };
  box.lotus = box.beams + set.beams.length;
  box.pool = box.lotus + set.lotus.length;
  box.magpies = box.pool + POOL;
  box.count = box.magpies + set.magpies.length * 2;
  const glow = { cars: set.glows.length, jets: 0, lotus: 0, sky: 0, pool: 0, lovers: 0, sparks: 0, count: 0 };
  glow.jets = glow.cars + set.spans.length * HEADLIGHTS;
  glow.lotus = glow.jets + JETS;
  glow.sky = glow.lotus + set.lotus.length;
  glow.pool = glow.sky + set.sky.length;
  glow.lovers = glow.pool + POOL;
  glow.sparks = glow.lovers + 2;
  glow.count = glow.sparks + set.bursts.length * (SPARKS + 1);
  return { box, glow };
}

export function SilverRiver() {
  const tier = useEnvTier();
  const set = useMemo(() => silverRiverSet(tier), [tier]);
  const at = useMemo(() => plan(set), [set]);
  const parts = useMemo(makeKit, []);
  const boxes = useRef<THREE.InstancedMesh>(null),
    columns = useRef<THREE.InstancedMesh>(null),
    panes = useRef<THREE.InstancedMesh>(null),
    glows = useRef<THREE.InstancedMesh>(null),
    clouds = useRef<THREE.InstancedMesh>(null);
  // Lanterns: seconds since each lotus was set adrift (0: still floating),
  // and the released ones' positions and ages.
  const live = useMemo(
    () => ({
      lifted: new Float32Array(set.lotus.length),
      pool: new Float32Array(POOL * 4).fill(-1),
      next: 0,
      cooldown: 0,
      shown: false,
      out: false,
      stamped: false,
      spanCue: false,
      last: 0,
    }),
    [set],
  );
  useLayoutEffect(() => {
    const b = boxes.current!,
      c = columns.current!,
      p = panes.current!,
      g = glows.current!,
      k = clouds.current!;
    set.blocks.forEach((block, i) => putBlock(b, i, block));
    set.beams.forEach(({ a, b: to, w, c: paint }, i) => {
      dir.set(to[0] - a[0], to[1] - a[1], to[2] - a[2]);
      const length = dir.length();
      quat.setFromUnitVectors(UP, dir.multiplyScalar(1 / Math.max(1e-6, length)));
      mat.compose(pos.set((a[0] + to[0]) / 2, (a[1] + to[1]) / 2, (a[2] + to[2]) / 2), quat, scl.set(w, length, w));
      b.setMatrixAt(at.box.beams + i, mat);
      b.setColorAt(at.box.beams + i, color.set(paint));
    });
    mat.makeScale(0, 0, 0);
    for (let i = at.box.lotus; i < at.box.count; i++) {
      b.setMatrixAt(i, mat);
      b.setColorAt(i, color.set("#1b1e26"));
    }
    set.lotus.forEach((l, i) => b.setColorAt(at.box.lotus + i, color.set(l.c)));
    for (let i = 0; i < POOL; i++) b.setColorAt(at.box.pool + i, color.set("#ffd9a0"));
    set.magpies.forEach((_, i) => b.setColorAt(at.box.magpies + i * 2 + 1, color.set("#f1f1ea")));
    set.columns.forEach((block, i) => putBlock(c, i, block));
    set.panes.forEach((pane, i) => {
      putBox(p, i, pane.p[0], pane.p[1], pane.p[2], pane.w, pane.h, 1, pane.ry);
      p.setColorAt(i, color.set(pane.c));
    });
    // Lights keep their colours (set once here); only the fountain's jets
    // cycle theirs each frame.
    for (let i = 0; i < at.glow.count; i++) {
      g.setMatrixAt(i, mat);
      g.setColorAt(i, color.set(i < set.glows.length ? set.glows[i].c : "#ffd9a0"));
    }
    for (let i = at.glow.cars; i < at.glow.jets; i++) g.setColorAt(i, color.set((i - at.glow.cars) % 2 ? "#fff4d6" : "#ff5448"));
    set.lotus.forEach((l, i) => g.setColorAt(at.glow.lotus + i, color.set(l.c).multiplyScalar(0.85)));
    set.sky.forEach((_, i) => g.setColorAt(at.glow.sky + i, color.set(i % 3 ? "#ffb35c" : "#ffd98a").multiplyScalar(0.8)));
    g.setColorAt(at.glow.lovers, color.set("#fff1c2"));
    g.setColorAt(at.glow.lovers + 1, color.set("#bfe0ff"));
    set.bursts.forEach((burst, n) => {
      for (let j = 0; j <= SPARKS; j++) g.setColorAt(at.glow.sparks + n * (SPARKS + 1) + j, color.set(burst.c).multiplyScalar(j % 4 === 1 ? 1.5 : 1));
    });
    set.clouds.forEach((cloud, i) => {
      k.setMatrixAt(i, mat);
      k.setColorAt(i, color.set(cloud.c));
    });
    for (const mesh of [b, c, p, g, k]) {
      mesh.count = 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor!.needsUpdate = true;
    }
    live.shown = false;
    cruise.ready = true;
    return () => {
      cruise.ready = false;
    };
  }, [set, at, live]);

  useFrame(({ clock, camera }, delta) => {
    const b = boxes.current,
      c = columns.current,
      p = panes.current,
      g = glows.current,
      k = clouds.current;
    if (!b || !c || !p || !g || !k) return;
    if (!cruise.on) {
      if (live.shown) {
        for (const mesh of [b, c, p, g, k]) mesh.count = 0;
        live.shown = false;
        live.lifted.fill(0);
        live.pool.fill(-1);
        live.stamped = live.spanCue = false;
      }
      return;
    }
    const t = clock.elapsedTime,
      dt = Math.min(delta, 0.5),
      { s, u } = cruise;
    // The far set appears once the ferry is past the island's lip (from the
    // gate it would be dark shapes in a daylit sky); the gate's own lantern
    // light is there from the start.
    const out = s > 0.085;
    if (!live.shown || live.out !== out) {
      b.count = out ? at.box.count : 0;
      c.count = out ? set.columns.length : 0;
      p.count = out ? set.panes.length : 0;
      k.count = out ? set.clouds.length : 0;
      g.count = at.glow.count;
      live.shown = true;
      live.out = out;
    }
    const still = reducedMotion();
    // Lights come up with the dusk as the ferry clears the gate.
    const lit = smooth((s - 0.02) / 0.09);
    parts.glow.color.setScalar(lit);
    parts.pane.color.setScalar(lit * 0.85);
    parts.cloud.opacity = 0.82 * lit;
    camera.updateMatrixWorld();
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    upward.setFromMatrixColumn(camera.matrixWorld, 1);
    back.setFromMatrixColumn(camera.matrixWorld, 2);

    // The ribbon unrolls ahead of the bow and drains away astern on the way
    // home (the stub by the island always stays).
    const [s0, s1] = RIBBON_SPAN;
    showRibbon(s0 + (s1 - s0) * smooth((s - 0.8) / 0.2), Math.min(s1, Math.max(s, s0) + 0.16 * smooth((s - 0.03) / 0.05)));
    const afloat = ribbonAt;

    // Fixed lights: towers' beacons, bridge lamps, stars, the river's sparkle.
    for (let i = 0; i < set.glows.length; i++) {
      const glow = set.glows[i];
      const size = glow.s !== undefined && !afloat(glow.s) ? 0 : glow.size * (glow.blink ? 0.7 + 0.3 * Math.sin(t * glow.blink * 6.283 + i * 1.7) : 1);
      putSprite(g, i, glow.p[0], glow.p[1], glow.p[2], size, size * (glow.h ?? 1));
    }
    // Headlights sliding over each bridge; the first one's rainbow fountain.
    for (let n = 0; n < set.spans.length; n++) {
      const span = set.spans[n],
        sin = Math.sin(span.heading),
        cos = Math.cos(span.heading);
      for (let j = 0; j < HEADLIGHTS; j++) {
        const way = j % 2 ? 1 : -1;
        const side = (((t * (2.6 + j * 0.3) * way + j * 9.7 + n * 3) % 28) + 28) % 28 - 14;
        const i = at.glow.cars + n * HEADLIGHTS + j;
        putSprite(g, i, span.x - cos * side + sin * way * 0.55, DECK_Y + 0.55, span.z + sin * side + cos * way * 0.55, 0.42);
      }
      if (span.kind !== "fountain") continue;
      for (let j = 0; j < JETS; j++) {
        // Jets leave both sides of the deck, clear of the channel, and fall.
        const way = j % 2 ? 1 : -1,
          lane = Math.floor(j / 2) % 10,
          side = (lane < 5 ? -1 : 1) * (RIBBON_HALF + 1 + (lane % 5) * 1.9);
        const f = (t * 0.55 + j * 0.37) % 1,
          out = way * (1.3 + f * 5.2),
          y = DECK_Y + 0.4 + 1.6 * f - 7.2 * f * f;
        const i = at.glow.jets + j;
        putSprite(g, i, span.x - cos * side + sin * out, y, span.z + sin * side + cos * out, y < RIVER_Y ? 0 : 0.5 - f * 0.2);
        putColor(g, i, color.setHSL((lane / 10 + t * 0.07) % 1, 0.9, 0.6));
      }
    }
    if (!live.spanCue && s > set.spans[0].s - 0.02) {
      live.spanCue = true;
      cue("fountain");
    }

    // Lotus lanterns: afloat until the hull brushes them, then they rise.
    const sin = Math.sin(cruise.heading),
      cos = Math.cos(cruise.heading);
    const near = s > LANTERN_SPAN[0] - 0.03 && s < LANTERN_SPAN[1] + 0.03;
    for (let i = 0; i < set.lotus.length; i++) {
      const lotus = set.lotus[i];
      let age = live.lifted[i];
      if (!age && near) {
        const dx = lotus.x - cruise.x,
          dz = lotus.z - cruise.z;
        if (Math.abs(dx * sin + dz * cos) < 3.3 && Math.abs(dz * sin - dx * cos) < 1.5) {
          age = 0.001;
          countLantern();
          sound("chime", { gain: 0.16 + (i % 5) * 0.03, pan: (i % 3) - 1 });
        }
      }
      if (age) live.lifted[i] = age += dt;
      const shown = afloat(lotus.s) && age < 16 ? 1 - smooth((age - 12) / 4) : 0;
      const y = RIVER_Y + 0.14 + Math.sin(t * 1.4 + i) * 0.03 + (age ? 1.1 * age + 2.2 * (1 - Math.exp(-age * 1.4)) : 0);
      const x = lotus.x + (age ? Math.sin(i * 2.1) * age * 0.3 : 0),
        z = lotus.z + (age ? Math.cos(i * 1.3) * age * 0.3 : 0);
      putBox(b, at.box.lotus + i, x, y, z, 0.36 * shown, 0.22 * shown, 0.36 * shown, i + t * 0.2);
      putSprite(g, at.glow.lotus + i, x, y + 0.22, z, shown * (age ? 1.5 : 1.05) * (0.9 + 0.1 * Math.sin(t * 5 + i * 3)));
    }
    // Sky lanterns drifting up through the dark.
    for (let i = 0; i < set.sky.length; i++) {
      const lantern = set.sky[i];
      const f = (lantern.phase + (t * lantern.rise) / 30) % 1;
      const size = near || s > LANTERN_SPAN[0] - 0.12 ? lantern.size * smooth(f / 0.08) * smooth((1 - f) / 0.2) : 0;
      putSprite(g, at.glow.sky + i, lantern.x + Math.sin(t * 0.3 + i) * 0.8, RIVER_Y + 0.6 + f * 30, lantern.z + f * 5, size);
    }
    // The rider's own lanterns, released from the aft deck.
    live.cooldown -= dt;
    if (cruise.release) {
      cruise.release = false;
      if (live.cooldown <= 0 && s > 0.1 && s < 0.9) {
        live.cooldown = 0.4;
        const o = (live.next++ % POOL) * 4;
        // From the rider's raised hands.
        live.pool[o] = runtime.x;
        live.pool[o + 1] = 1.25;
        live.pool[o + 2] = runtime.z;
        live.pool[o + 3] = 0;
        countLantern();
        sound("chime", { gain: 0.3 });
      }
    }
    for (let i = 0; i < POOL; i++) {
      const o = i * 4;
      let age = live.pool[o + 3];
      if (age >= 0) {
        age = live.pool[o + 3] = age + dt > 22 ? -1 : age + dt;
        live.pool[o + 1] += dt * (0.5 + 0.7 * Math.exp(-age * 0.2));
        live.pool[o] += dt * 0.35;
        live.pool[o + 2] += dt * Math.sin(age * 0.6 + i) * 0.25;
      }
      const shown = age < 0 ? 0 : smooth(age / 0.4) * (1 - smooth((age - 17) / 5));
      putBox(b, at.box.pool + i, live.pool[o], live.pool[o + 1], live.pool[o + 2], 0.3 * shown, 0.4 * shown, 0.3 * shown, i);
      putSprite(g, at.glow.pool + i, live.pool[o], live.pool[o + 1], live.pool[o + 2], shown * 1.7 * (0.92 + 0.08 * Math.sin(t * 7 + i)));
    }

    // Magpies fly in to build the arch, hold, and scatter once the ferry is through.
    const gather = (s - 0.735) / 0.06,
      scatter = smooth((s - 0.84) / 0.035);
    const birds = s > 0.7 && s < 0.9;
    if (birds || live.last) {
      live.last = birds ? 1 : 0;
      for (let i = 0; i < set.magpies.length; i++) {
        const bird = set.magpies[i];
        const come = still ? 1 : smooth((gather - bird.delay) / 0.45);
        const go = still ? 0 : scatter;
        const k0 = come * (1 - go),
          lift = go * 9 + (1 - come) * 0;
        const x = bird.from[0] + (bird.slot[0] - bird.from[0]) * k0,
          y = bird.from[1] + (bird.slot[1] - bird.from[1]) * k0 + lift,
          z = bird.from[2] + (bird.slot[2] - bird.from[2]) * k0;
        const perched = come > 0.98 && go < 0.02;
        const shown = birds ? (still ? smooth(gather / 0.6) * (1 - scatter) : smooth((gather + 0.4) / 0.3) * (1 - smooth((s - 0.885) / 0.012))) : 0;
        const yaw = perched ? set.arch.heading + (i % 2 ? 0.5 : -0.5) : Math.atan2(bird.slot[0] - bird.from[0], bird.slot[2] - bird.from[2]) + go * 2.4 + bird.turn * 0.1;
        const flap = perched ? 0.22 : Math.abs(Math.cos(t * 13 + bird.turn));
        putBox(b, at.box.magpies + i * 2, x, y, z, 0.24 * shown, 0.2 * shown, 0.56 * shown, yaw);
        putBox(b, at.box.magpies + i * 2 + 1, x, y + (perched ? 0 : 0.06), z, (0.22 + 0.8 * flap) * shown, 0.05 * shown, 0.26 * shown, yaw);
      }
    }
    // Altair and Vega: one star from each bank, meeting on the crown.
    {
      const meet = smooth((s - 0.755) / 0.05),
        fade = birds ? (1 - smooth((s - 0.86) / 0.03)) * smooth((s - 0.72) / 0.02) : 0;
      const { x, z, heading, half, rise } = set.arch;
      for (let n = 0; n < 2; n++) {
        const side = n ? 1 : -1,
          d = side * (half + 2) * (1 - meet) + side * 0.5 * meet;
        const y = RIVER_Y + 1.6 + (rise + 0.4) * meet;
        putSprite(g, at.glow.lovers + n, x - Math.cos(heading) * d, y, z + Math.sin(heading) * d, fade * (2.2 + meet * 1.6 + 0.3 * Math.sin(t * 4 + n)));
      }
      if (!live.stamped && s >= ARCH_AT) {
        live.stamped = true;
        earnSilverRiver();
      }
    }

    // Fireworks over the island as the ferry comes home.
    for (let n = 0; n < set.bursts.length; n++) {
      const burst = set.bursts[n],
        age = u - burst.at,
        base = at.glow.sparks + n * (SPARKS + 1);
      // The shell climbs for a second, then bursts.
      putSprite(g, base, burst.p[0], burst.p[1] - 14 * (1 - smooth((age + 1.1) / 1.1)), burst.p[2], !still && age > -1.1 && age < 0 ? 0.6 : 0);
      const open = age > 0 && age < 2.8 && !still;
      const reach = 6.5 * (1 - Math.exp(-age * 2.4)),
        size = open ? 0.95 * (1 - smooth((age - 1.2) / 1.6)) : 0;
      for (let j = 0; j < SPARKS; j++) {
        const d = SPARK_DIRS[j];
        putSprite(g, base + 1 + j, burst.p[0] + d[0] * reach, burst.p[1] + d[1] * reach - 0.7 * age * age, burst.p[2] + d[2] * reach, size * (j % 3 ? 1 : 1.4));
      }
    }

    // Cloud banks face the camera.
    for (let i = 0; i < set.clouds.length; i++) {
      const cloud = set.clouds[i];
      putSprite(k, i, cloud.p[0], cloud.p[1], cloud.p[2], cloud.size * (i % 2 ? 1 : -1), cloud.size * 0.5);
    }
    b.instanceMatrix.needsUpdate = true;
    g.instanceMatrix.needsUpdate = true;
    g.instanceColor!.needsUpdate = true;
    k.instanceMatrix.needsUpdate = true;
  });

  const material = riverLifeMaterial,
    { box, cyl } = riverLifeGeometry;
  return (
    <group name="silver-river" key={tier}>
      <instancedMesh ref={boxes} args={[box, material, at.box.count]} frustumCulled={false} receiveShadow raycast={noRaycast} dispose={null} />
      <instancedMesh ref={columns} args={[cyl, material, set.columns.length]} frustumCulled={false} receiveShadow raycast={noRaycast} dispose={null} />
      <instancedMesh ref={panes} args={[parts.plane, parts.pane, set.panes.length]} frustumCulled={false} raycast={noRaycast} dispose={null} />
      <instancedMesh ref={clouds} args={[parts.plane, parts.cloud, set.clouds.length]} frustumCulled={false} raycast={noRaycast} renderOrder={1} dispose={null} />
      <instancedMesh ref={glows} args={[parts.plane, parts.glow, at.glow.count]} frustumCulled={false} raycast={noRaycast} renderOrder={2} dispose={null} />
    </group>
  );
}
