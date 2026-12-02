// Pop-up book for the stanford shots (film/POPUP.md). Uses Home's film/harness/popup.mjs and letters.mjs.
// One local change to the look, asked for by the director ("soft shading so white relief reads as relief"): the paper
// colour is multiplied by the lit scene's brightness at that pixel (0.62..1), so cast shadows and dark sides stay
// visible on the paper. It is a text substitution on POPUP's fragment line; popup.mjs itself is untouched.
import { enterStanford } from "./_stanford.mjs";
import { POPUP, waveRadius } from "../harness/popup.mjs";
import { LETTERS } from "../harness/letters.mjs";
const A = "uPaper * 1.12 * sh", B = A + " * (0.62 + 0.38 * clamp(dot(gl_FragColor.rgb, vec3(0.3, 0.6, 0.1)) * 2.4, 0.0, 1.0))";
// Second local change: the ink is decided per pixel, not per vertex. The island's ground is a few very large triangles,
// so with the per-vertex value the lawns and paving stayed paper long after the wave had passed them.
const C = "smoothstep(0.55, 1.0, vPopG)", D = "smoothstep(0.55, 1.0, popGf(vPopW.xz))";
const E = 'const FP = "uniform vec3 uPaper;', F = E + ' uniform vec3 uPopC[3]; uniform float uPopR[3]; uniform float uPopSoft; float popGf(vec2 p) { float g = 0.0; for (int i = 0; i < 3; i++) { g = max(g, 1.0 - smoothstep(uPopR[i] - uPopSoft, uPopR[i], distance(p, uPopC[i].xz))); } return g; }';
// Third: anything within 0.15-0.5 m of the ground (paving, paths, kerbs) is not flattened. Those slabs are large
// triangles too, and flattened per vertex they sank under the lawn and came back in one frame when the wave ended.
const G = "mix(0.03, 1.0, popBack(g))", H = "mix(mix(0.03, 1.0, popBack(g)), 1.0, 1.0 - smoothstep(0.15, 0.5, popW.y - gr))";
for (const k of [A, C, E, G]) if (!POPUP.includes(k)) throw new Error("popup.mjs changed: not found: " + k);
export const POP = POPUP.replace(A, B).replace(C, D).replace(E, F).replace(G, H);
export const enterPop = (hour, extra = "") => async (page) => { await enterStanford(hour)(page); await page.evaluate(`(async () => { ${POP}; ${LETTERS}; ${extra}; return 1; })()`); };
export const BEAT = 27.905, GROUND = 0.3;
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
// Radius that jumps to steps[k] on beat k (table frames), eased over `ease` frames, and holds.
export const beatSteps = (frames, steps, r0, ease = 10) => Array.from({ length: frames + 1 }, (_, f) => { const k = Math.min(steps.length - 1, Math.floor(f / BEAT)), a = k ? steps[k - 1] : r0; return +(a + (steps[k] - a) * easeOut((f - k * BEAT) / ease)).toFixed(3); });
export { waveRadius };
