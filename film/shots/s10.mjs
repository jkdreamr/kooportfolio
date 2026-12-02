// s10 (112f): opens behind the football that closed s9 (leather cover, frames 0-3, lifting clear by frame 8), already
// moving straight at Hoover Tower's real door, which swings open onto a dark doorway (frames 0-43, island); then the
// vault, entered through a dark passage: one straight rising line over the floor to the open chest's gold (44-111).
// The vault is a separate scene, so the two halves are rendered in two passes into the same frame folder and joined
// in the doorway's darkness: FILM_PART=a --to 44 (at 60 fps), then FILM_PART=b --from 44 --to 120.
import { enterStanford, enterVault, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame, DOOR_FRAMES } from "./_stanford_steady.mjs";
import { doorFix, vaultFix } from "./_stanford_fix.mjs";
const b = process.env.FILM_PART === "b";
export default { id: "s10", frames: 112, pageSetup, preroll: b ? 0 : 30, setup: b ? enterVault : enterStanford(17.6),
  frame: b ? tableFrame(tables.s10b, { f0: DOOR_FRAMES, fx: vaultFix }) : tableFrame(tables.s10a, { fx: doorFix }) };
