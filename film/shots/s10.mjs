// s10 (122f: the ring chain trims the flat cover frames at both joins and gives the vault 10 more): opens behind the dark of the round arch that closed the Oval flight (dark cover, frames 0-3, a round hole
// opening from the centre by frame 20), already
// moving straight at Hoover Tower's real door, which swings open onto a dark doorway (frames 0-43, island); then the
// vault, entered through a dark passage: one straight rising line over the floor to the open chest's gold (44-121), where a gold disc swells to fill the lens for the last 3 preview frames (the run opens behind the same gold).
// The vault is a separate scene, so the two halves are rendered in two passes into the same frame folder and joined
// in the doorway's darkness: FILM_PART=a --to 44 (at 60 fps), then FILM_PART=b --from 44 --to 130.
import { enterStanford, enterVault, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame, DOOR_FRAMES } from "./_stanford_steady.mjs";
import { doorFix, vaultFix, ringOpen, portal, both, DARK, GOLD } from "./_stanford_fix.mjs";
const b = process.env.FILM_PART === "b";
export default { id: "s10", frames: 122, pageSetup, preroll: b ? 0 : 30, setup: b ? enterVault : enterStanford(17.6),
  frame: b ? tableFrame(tables.s10b, { f0: DOOR_FRAMES, fx: both(vaultFix, portal(GOLD, tables.s10b, 76, 1.9, { grow: [24, 0.3], f0: DOOR_FRAMES })) }) : tableFrame(tables.s10a, { fx: both(doorFix, ringOpen(DARK)) }) };
