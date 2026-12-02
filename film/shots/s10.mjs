// s10 (112f): at Hoover Tower's real door until it fills the lens (frames 0-39, island), then the vault room
// already travelling: over the floor gold, across the open chest, out along the wall (frames 40-111 + handles).
// The door is a solid mesh and the vault is a separate scene, so the two halves are rendered in two passes into
// the same frame folder: FILM_PART=a --to 40 (at 60 fps), then FILM_PART=b --from 40 --to 120.
import { enterStanford, enterVault, pageSetup } from "./_stanford.mjs";
import { flyFrame } from "./_fly.mjs";
import { door, vault } from "./_stanford_paths.mjs";
export const DOOR_FRAMES = 40;
const b = process.env.FILM_PART === "b";
export default { id: "s10", frames: 112, pageSetup, preroll: b ? 0 : 30, setup: b ? enterVault : enterStanford(17.6),
  frame: b ? flyFrame(vault, { hour: "17.6", t0: -DOOR_FRAMES / 60 }) : flyFrame(door, { hour: "17.6" }) };
