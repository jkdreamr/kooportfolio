import type { Kit } from "../kit";
import * as f from "../furniture";
import { onBack, onLeft, wallsOf } from "./common";

const MAT = "#3c554e",
  EDGE = "#2a3d38";

/**
 * Gym (Stanford): the floor under the equipment (scenes/gym draws the
 * equipment itself, core/gymStations.ts lays it out) and the life around
 * it: the crew's photo and oar, the whiteboard, water, chalk and towels.
 */
export function gym(k: Kit) {
  const w = wallsOf("gym");

  // Floors: the machine row, the turf strip, the cardio line, the mat corner.
  k.at(-14.9, 4.3, 0, () => f.rug(k, 2.6, 17.4, MAT, EDGE));
  k.at(-14.9, -11.4, 0, () => f.rug(k, 2.6, 5.6, MAT, EDGE));
  k.at(10.8, 1.5, 0, () => f.rug(k, 9.2, 12, "#3f6b45", "#2f5236", "#e8e4d4"));
  k.at(8.8, 11.7, 0, () => f.rug(k, 10.8, 4.8, MAT, EDGE));
  // Rubber under the free-weight row and the middle benches.
  k.at(0, -17.4, 0, () => f.rug(k, 15.6, 3.2, "#2f3a3c", "#252c2e"));
  k.at(-10.5, 1.7, 0, () => f.rug(k, 2.2, 10, "#2f3a3c", "#252c2e"));
  k.at(-8, 11, 0, () => f.rug(k, 6.2, 6.6, "#567469", EDGE));

  // Walls: the crew, the oar, today's board, the clock and a pennant.
  onLeft(k, w, -15.2, 3.5, () =>
    f.readableFrame(k, { id: "crew", label: "Team photo", title: "Coxswain", text: "Josh trains with Stanford men's rowing, where he coxes." }, 2, 1.3, ["#dfe6e2", "#8c2f2f", "#3c554e"]));
  onLeft(k, w, -7.7, 3.8, () =>
    k.prop({ id: "oar", label: "Mounted oar", verb: "Tap the blade", motion: { kind: "wobble", axis: "z", angle: 0.05 }, sound: "oar", anchor: 0, reach: 2.8 }, () => f.mountedOar(k, 3.6, "#8c2f2f")));
  onLeft(k, w, 14.8, 3.1, () => f.whiteboard(k, "board", "Whiteboard", 2.4, 1.5, ["Today", "Push, pull, legs", "Erg with the crew", "Stretch. Water. Repeat."], "Write the next line"));
  onLeft(k, w, 0.6, 3.6, () => f.wallClock(k, "#dfe6e2"));
  onLeft(k, w, 9.7, 3.4, () => f.pennant(k, "#8c2f2f"));
  for (const x of [-12.75, -4.25, 4.25, 12.75]) f.windowLight(k, x, w.backZ, 3);
  // Training posters and Stanford banners between the windows and machines.
  const poster = (c: string, band: string) => {
    k.slab([0, 0, 0.03], [1, 1.4, 0.04], "#2b3134");
    k.slab([0, 0.12, 0.06], [0.86, 0.92, 0.02], c);
    k.slab([0, -0.47, 0.06], [0.86, 0.2, 0.02], band);
    k.slab([0, 0.12, 0.075], [0.5, 0.08, 0.01], "#f1ede2");
  };
  const banner = () => {
    k.slab([0, 0, 0.03], [0.8, 1.6, 0.03], "#8c1515");
    k.slab([0, 0.35, 0.05], [0.5, 0.5, 0.01], "#f1ede2");
    k.slab([0, -0.6, 0.05], [0.8, 0.08, 0.01], "#f1ede2");
  };
  for (const [x, c, band] of [[-15.2, "#4f86a0", "#f5e05a"], [-8.25, "#a44b35", "#f1ede2"], [8.25, "#3f6b45", "#f1ede2"], [15.2, "#7a5578", "#f5e05a"]] as const)
    onBack(k, w, x, 3.2, () => poster(c, band));
  for (const x of [-2.1, 2.1]) onBack(k, w, x, 3.1, banner);
  for (const [z, c] of [[-11.8, "#c98a4b"], [-3.6, "#4f86a0"], [4.2, "#a44b35"]] as const) onLeft(k, w, z, 3.2, () => poster(c, "#f1ede2"));
  for (const z of [-1.5, 7.1]) onLeft(k, w, z, 3.1, banner);

  // Against the divider: water, and a table with the boombox.
  k.at(4.5, -5.5, 0, () => f.waterCooler(k, "water"));
  k.at(-3.4, -5.55, 0, () => {
    f.consoleTable(k, 2, "#46535a");
    k.at(0.5, 0, 0, () => {
      k.box([0, 0.2, 0], [0.9, 0.4, 0.3], "#2b3134");
      for (const x of [-0.26, 0.26]) k.cyl([x, 0.2, 0.16], [0.13, 0.03, 0.13], "#9aa3a3", [Math.PI / 2, 0, 0]);
      k.prop({ id: "boombox", label: "Boombox", verb: "Play", verbOn: "Stop", motion: { kind: "spin", speed: 5, axis: "z" }, pivot: [0, 0.2, 0], action: { type: "tune", tune: "backroom" }, sound: "tap", pop: "♪", anchor: 0.8 }, () =>
        k.slab([0, 0.2, 0.165], [0.1, 0.03, 0.02], "#c9603f"));
    }, 0.91);
  });

  // The crew's own erg, off the end of the cardio line.
  k.at(13.6, 13.4, Math.PI / 2, () => f.erg(k, "erg"), 0, 0.7);
  // A kettlebell to swing by the rack, a medicine ball on the turf.
  k.at(11, -4.5, 0, () =>
    k.prop({ id: "kettlebell", label: "Kettlebell", verb: "Swing", motion: { kind: "wobble", axis: "x", angle: 0.7 }, pivot: [0, 0.3, 0], sound: "whoosh", anchor: 0.6 }, () => {
      k.ball([0, 0.14, 0], [0.12, 0.12, 0.12], "#34494a");
      k.slab([0, 0.29, 0], [0.16, 0.04, 0.04], f.STEEL);
    }));
  k.at(9.4, 6.9, 0, () => f.bouncyBall(k, "med-ball", "soccer", "Medicine ball"));
  // The mat corner: a ball to bounce and a fan.
  k.at(-5.2, 13, 0, () => {
    k.solid(0.64, 0.64);
    k.prop({ id: "exercise-ball", label: "Exercise ball", verb: "Bounce", motion: { kind: "hop", height: 0.5, bounces: 3 }, sound: "bounce", anchor: 1 }, () => k.ball([0, 0.32, 0], [0.32, 0.32, 0.32], "#4f86a0"));
  });
  k.at(-5.4, 15.6, 0, () => f.fan(k, "fan"));

  // Front right: chalk, towels, a bench to catch your breath.
  k.at(6.6, 15.4, 0, () => {
    k.at(-1.6, 0, 0, () => {
      k.solid(0.6, 0.6);
      k.cyl([0, 0.45, 0], [0.06, 0.9, 0.06], f.STEEL);
      k.cyl([0, 0.04, 0], [0.3, 0.07, 0.3], f.STEEL);
      k.cyl([0, 0.92, 0], [0.3, 0.14, 0.3], "#2b3134");
      k.prop({ id: "chalk", label: "Chalk bowl", verb: "Chalk up", motion: { kind: "pulse", amount: 0.3 }, pivot: [0, 0.98, 0], sound: "paper", pop: "☁", anchor: 1.4 }, () => k.ball([0, 0.98, 0], [0.24, 0.07, 0.24], "#f1ede2"));
    });
    k.at(0.6, 0, 0, () => {
      f.bench(k, 2.4, "#7c5540");
      f.seatSpot(k, "bench", "Bench", [0, 0.02, 0.05]);
      k.at(0.7, 0, 0.3, () => f.duffel(k, "#8c2f2f"), 0.56);
    });
    k.at(2.6, 0.1, 0, () => {
      k.box([0, 0.6, 0], [0.9, 1.2, 0.5], "#624a36");
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) k.cyl([-0.2 + j * 0.4, 0.3 + i * 0.36, 0.2], [0.13, 0.4, 0.13], (i + j) % 2 ? "#dfe6e2" : "#a6b6a4", [Math.PI / 2, 0, 0]);
    });
  });
  k.at(-3.6, 17, 0, () => f.wateredPlant(k, "snake-plant", 1, 1.2, "Snake plant"));
}
