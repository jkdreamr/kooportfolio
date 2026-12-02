// s10 (112f): straight at Hoover Tower's real door until it fills the lens (frames 0-39, island), then the vault
// already travelling: one straight line over the floor coins to the open chest's gold (frames 40-111 + handles).
// The door is a solid mesh and the vault is a separate scene, so the two halves are rendered in two passes into
// the same frame folder: FILM_PART=a --to 40 (at 60 fps), then FILM_PART=b --from 40 --to 120.
import { enterStanford, enterVault, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame, DOOR_FRAMES } from "./_stanford_steady.mjs";
import { doorFix, vaultFix } from "./_stanford_fix.mjs";
const b = process.env.FILM_PART === "b";
export default { id: "s10", frames: 112, pageSetup, preroll: b ? 0 : 30, setup: b ? enterVault : enterStanford(17.6),
  frame: b ? tableFrame(tables.s10b, { f0: DOOR_FRAMES, fx: vaultFix }) : tableFrame(tables.s10a, { fx: doorFix }) };
