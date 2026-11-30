/**
 * What the lawn things do (lazy, with the VillageFill art): every fill prop
 * except the benches (they are seats, core/seatPlaces) and the trees, plus
 * the village's older outdoor things that had no prompt (the bike racks, the
 * quad fountain, the ponds, the animals). Each use says a short line, plays a
 * cue and puffs a little effect; the first use is a find (core/discoveries).
 */
import { cue, type Cue } from "../core/audio/cues";
import { BIKE_RACK_SOLIDS } from "../core/bikeRacks";
import { campus, campusFountainWorld } from "../core/campus";
import { campusDistrictOffsetZ, campusDistrictScale } from "../core/campusDistrict";
import type { Interactable } from "../core/interactables";
import { POND } from "../core/pond";
import { canStand } from "../core/world";
import { runtime, useGame } from "../core/store";
import { FILL_SEAT_TOP, VILLAGE_FILL, type FillKind } from "../core/villageFill";
import { standSpot } from "../core/seatPlaces";
import { playerSeat, sitOn, type Seat } from "../core/seats";
import { animalsInWorld, wildlifeClock, type Animal } from "../core/wildlife";

export type FillWorld = "home" | "stanford";
export const fillRoom = (world: FillWorld) => `village:${world}`;

/** Effects the art chunk draws: which, where, since when (frame seconds). */
export type FxKind = "hearts" | "sparkle" | "splash" | "petals" | "notes" | "disc";
export const fx = {
  t: 0,
  slots: Array.from({ length: 4 }, () => ({ kind: "sparkle" as FxKind, x: 0, y: 0, z: 0, at: -99 })),
  next: 0,
};
export function puff(kind: FxKind, x: number, y: number, z: number) {
  const slot = fx.slots[fx.next];
  fx.next = (fx.next + 1) % fx.slots.length;
  slot.kind = kind;
  slot.x = x;
  slot.y = y;
  slot.z = z;
  slot.at = fx.t;
}

/** The last line said, so a first find can add its count to it. */
export const lastLine = { text: "" };
const say = (text: string) => {
  lastLine.text = text;
  useGame.setState({ notice: text });
};

type Kind = {
  label: string;
  verb: string;
  cue: Cue;
  fx: FxKind;
  /** Lines in turn; Stanford's are plain facts. */
  lines: Record<FillWorld, readonly string[]>;
  y?: number;
  reach?: number;
};
const both = (lines: readonly string[]) => ({ home: lines, stanford: lines });
const KINDS: Partial<Record<FillKind | "animal-cat" | "animal-dog" | "animal-duck" | "animal-rabbit" | "quadFountain" | "duckPond", Kind>> = {
  lamp: {
    label: "Lamp post",
    verb: "Tap the lamp",
    cue: "ui-toggle",
    fx: "sparkle",
    y: 2.6,
    lines: {
      home: ["The lantern hums and brightens a little.", "A moth circles the glass, then gives up.", "Somebody polished this one. It gleams."],
      stanford: [
        "Stanford opened to students in 1891, six years after Leland and Jane Stanford founded it.",
        "The university was founded in memory of the Stanfords' only son, Leland Jr.",
        "Stanford's campus covers about 8,180 acres, one of the largest in the US.",
      ],
    },
  },
  bed: {
    label: "Flower bed",
    verb: "Smell the flowers",
    cue: "rustle",
    fx: "petals",
    y: 0.9,
    lines: {
      home: ["Sweet peas and lavender. A bee is already on it.", "Marigolds: warm and a little peppery.", "Someone weeded this morning. Not a single weed."],
      stanford: ["California poppies, the state flower.", "Lavender and sage: tough, sunny, drought-friendly.", "A bee has the same idea."],
    },
  },
  mailbox: {
    label: "Mailbox",
    verb: "Check the mail",
    cue: "ui-open",
    fx: "sparkle",
    y: 1.5,
    lines: {
      home: ["A postcard from Seoul: “The bibimbap is unreal. Come visit!”", "A seed catalogue, dog-eared at the tomatoes.", "A letter for the cat. You put it back."],
      stanford: ["Stanford's ZIP code is 94305.", "A campus flyer: “Free pizza, CS talk, Gates 104.”", "Empty. Everyone emails."],
    },
  },
  rack: {
    label: "Bike rack",
    verb: "Ring a bell",
    cue: "ui-toggle",
    fx: "notes",
    y: 1.2,
    lines: {
      home: ["Brring! A bird answers from the hedge.", "Brring brring. Nobody minds.", "The rack's bikes are all unlocked. It's that kind of village."],
      stanford: [
        "Brring! Stanford is a bike campus: thousands of riders cross it every day.",
        "Campus paths have traffic circles just for bikes.",
        "Brring brring. Every rack fills up by the first lecture.",
      ],
    },
  },
  swing: {
    label: "Swing",
    verb: "Swing",
    cue: "flutter",
    fx: "sparkle",
    y: 1.6,
    lines: both(["Whee! You kick higher until the island tilts.", "Feet up, head back, sky everywhere.", "You try to jump off at the top. You chicken out."]),
  },
  slide: {
    label: "Slide",
    verb: "Slide down",
    cue: "flutter",
    fx: "sparkle",
    y: 1.7,
    lines: both(["Wheee! Faster than it looks.", "Static hair. Worth it.", "One more go. Okay, two."]),
  },
  crates: {
    label: "Market crates",
    verb: "Take an apple",
    cue: "rustle",
    fx: "sparkle",
    y: 1.3,
    lines: both(["Crunchy and cold. The sign says: help yourself.", "A pear instead. Perfectly ripe.", "You leave a coin in the tin."]),
  },
  laundry: {
    label: "Washing line",
    verb: "Feel the washing",
    cue: "rustle",
    fx: "sparkle",
    y: 1.7,
    lines: both(["Still a little damp. Smells like sunshine.", "A sock is missing its pair. Classic.", "You straighten a peg. Very neighbourly."]),
  },
  pond: {
    label: "Little pond",
    verb: "Skip a stone",
    cue: "splash",
    fx: "splash",
    y: 0.8,
    lines: both(["Plip, plip, plop. Three skips!", "One skip. The frog looks unimpressed.", "Four skips! Your best yet."]),
  },
  picnic: {
    label: "Picnic blanket",
    verb: "Have a snack",
    cue: "rustle",
    fx: "hearts",
    y: 0.8,
    lines: {
      home: ["A strawberry from the basket. Perfect.", "Cucumber sandwiches, crusts off. Fancy.", "Lemonade, still cold."],
      stanford: ["A burrito from the food truck. Still warm.", "Someone left a note: “take a cookie”. You do.", "Grapes and a library book. Ideal."],
    },
  },
  sign: {
    label: "Signpost",
    verb: "Read the signpost",
    cue: "ui-open",
    fx: "sparkle",
    y: 2.4,
    lines: {
      home: ["Cinema, Kitchen, Writing: all within a short stroll.", "Airport this way. Mind the jet.", "The arrows all say: you are home."],
      stanford: ["Telescope up the hill: the stars come out over the foothills.", "Main Quad, Memorial Church, Hoover Tower: straight on.", "The Dish is a radio telescope in the foothills; its hiking loop is a campus favourite."],
    },
  },
  cat: {
    label: "Cat",
    verb: "Pet the cat",
    cue: "purr",
    fx: "hearts",
    y: 0.7,
    reach: 1.8,
    lines: {
      home: ["Purrrr. She leans into your hand.", "She stretches, yawns, and ignores you. Fair.", "A slow blink. That's a cat “I love you”."],
      stanford: ["Purrrr. The Stanford Cat Network looks after the campus cats.", "She accepts one scratch behind the ears. Then, enough.", "A slow blink from the sunniest spot on the lawn."],
    },
  },
  doghouse: {
    label: "Doghouse",
    verb: "Knock",
    cue: "chirp",
    fx: "hearts",
    y: 1.2,
    lines: both(["A sleepy woof from inside.", "A tail thumps against the wall. Hello to you too.", "The water bowl's full. Good."]),
  },
  truck: {
    label: "Food truck",
    verb: "Buy a coffee",
    cue: "ui-confirm",
    fx: "hearts",
    y: 2.2,
    reach: 2.8,
    lines: {
      home: ["One iced coffee, extra ice. Thank you!", "A warm cinnamon roll. You eat it on the spot.", "Lemonade, the good kind."],
      stanford: ["One cold brew, coming up. You sip it as you walk.", "A breakfast burrito: campus fuel.", "A matcha latte. The line was worth it."],
    },
  },
  chalk: {
    label: "Chalkboard",
    verb: "Read the board",
    cue: "ui-open",
    fx: "sparkle",
    y: 1.3,
    lines: {
      home: ["Today: tomatoes, eggs, honey. Ask for the cat.", "Lost: one garden glove. Found: one garden glove.", "Quiz night at the Town Hall. Bring snacks."],
      stanford: ["Today's special: cold brew + a Big Game countdown.", "Stanford's unofficial mascot, the Tree, belongs to the marching band.", "The Axe goes to the winner of the Big Game against Cal, a tradition since 1933."],
    },
  },
  cafe: {
    label: "Café table",
    verb: "Peek at the laptop",
    cue: "ui-select",
    fx: "sparkle",
    y: 1.2,
    lines: {
      home: ["A recipe blog, forty tabs deep.", "Someone's writing a novel. Chapter one, again.", "A video call with grandma. You wave."],
      stanford: ["A problem set: “Prove it, then prove it faster.”", "Someone's cramming for a CS midterm.", "A startup pitch deck, slide 1 of 47."],
    },
  },
  frisbee: {
    label: "Frisbee game",
    verb: "Catch the frisbee",
    cue: "flutter",
    fx: "disc",
    y: 1.6,
    reach: 3.2,
    lines: {
      home: ["Nice catch! You flick it back.", "It skims your fingers. They cheer anyway.", "A perfect forehand. Show-off."],
      stanford: ["Nice catch! Ultimate frisbee is a big club sport on campus.", "You throw it back a little wobbly. Nobody minds.", "A perfect forehand. They ask if you're on the team."],
    },
  },
  sculpture: {
    label: "Sculpture",
    verb: "Look closer",
    cue: "ui-open",
    fx: "sparkle",
    y: 2,
    lines: {
      home: ["Abstract. Possibly a goose.", "The plaque just says: Untitled (Tuesday).", "Bronze, warm from the sun."],
      stanford: [
        "Stanford's Cantor Arts Center has one of the largest Rodin collections outside Paris.",
        "Outdoor art is all over campus: the Rodin garden, the New Guinea Sculpture Garden and more.",
        "Bronze, warm from the sun.",
      ],
    },
  },
  fountain: {
    label: "Fountain",
    verb: "Toss a coin",
    cue: "splash",
    fx: "splash",
    y: 1.5,
    lines: {
      home: ["Plink. A wish, kept to yourself.", "The coin flickers down to the others.", "A wish for sun, and maybe pie."],
      stanford: ["Plink. Fountain hopping is a long-running Stanford tradition.", "Wish made. Students wade through these on warm days.", "The coin settles with all the other wishes."],
    },
  },
  banner: {
    label: "Banner",
    verb: "Read the banner",
    cue: "ui-select",
    fx: "sparkle",
    y: 2.6,
    reach: 2.8,
    lines: {
      home: ["Welcome home!", "Village fair, Saturday.", "Go team!"],
      stanford: ["GO CARD! Stanford's colours are cardinal red and white.", "Beat Cal! The Big Game has been played since 1892.", "Stanford's sports teams are the Cardinal: the colour, not the bird."],
    },
  },
  "animal-cat": {
    label: "Cat",
    verb: "Pet the cat",
    cue: "purr",
    fx: "hearts",
    y: 0.6,
    reach: 1.7,
    lines: both(["Purrrr. She weaves round your ankles.", "She lets you pet her exactly once.", "A head bump. You've been chosen."]),
  },
  "animal-dog": {
    label: "Dog",
    verb: "Pet the dog",
    cue: "chirp",
    fx: "hearts",
    y: 0.7,
    reach: 1.8,
    lines: both(["Good dog! The tail goes everywhere.", "He rolls over for a belly rub.", "He brings you a stick. Then keeps it."]),
  },
  "animal-duck": {
    label: "Duck",
    verb: "Feed the ducks",
    cue: "quack",
    fx: "splash",
    y: 0.5,
    reach: 2.6,
    lines: both(["Quack! A small crowd gathers.", "The bravest duck takes the first crumb.", "Quack quack. They'd like seconds."]),
  },
  "animal-rabbit": {
    label: "Rabbit",
    verb: "Say hello",
    cue: "rustle",
    fx: "hearts",
    y: 0.4,
    reach: 1.8,
    lines: both(["Its nose twitches at you. A rabbit hello.", "It freezes, then decides you're fine.", "One ear up, one ear down. Cute."]),
  },
  quadFountain: {
    label: "Quad fountain",
    verb: "Toss a coin",
    cue: "splash",
    fx: "splash",
    y: 1.8,
    reach: 2.8,
    lines: {
      home: ["Plink."],
      stanford: [
        "Plink. The Main Quad's sandstone arcades opened with the university in 1891.",
        "Fountain hopping: a Stanford tradition on hot afternoons.",
        "Memorial Church, just past the Quad, is famous for its mosaics.",
      ],
    },
  },
  duckPond: {
    label: "Pond",
    verb: "Feed the ducks",
    cue: "quack",
    fx: "splash",
    y: 1,
    reach: 2.2,
    lines: both(["Quack! The ducks paddle over.", "A fish rises for a crumb too.", "The lily pads wobble. Quack."]),
  },
};

function lineFor(kind: Kind, world: FillWorld, turn: number) {
  const lines = kind.lines[world];
  return lines[turn % lines.length];
}

function item(
  world: FillWorld,
  id: string,
  key: keyof typeof KINDS,
  x: number,
  z: number,
  extra?: Partial<Interactable> & { act?: () => void },
): Interactable {
  const kind = KINDS[key]!;
  let turn = 0;
  return {
    id,
    room: fillRoom(world),
    x,
    z,
    y: kind.y ?? 1.4,
    reach: kind.reach ?? 2.2,
    label: kind.label,
    verb: kind.verb,
    kind: "village-fill",
    ...extra,
    use: () => {
      const [ix, iz] = extra?.position ? extra.position() : [x, z];
      extra?.act?.();
      say(lineFor(kind, world, turn++));
      cue(kind.cue, { gain: 0.7 });
      puff(kind.fx, ix, kind.y ?? 1.4, iz);
    },
  };
}

/** Where the slide lets you off (its foot, in front of the chute). */
function slideFoot(world: FillWorld, x: number, z: number, turn: number): [number, number] {
  for (const d of [2.2, 2.6, 3]) {
    const fx = x + Math.sin(turn) * d,
      fz = z + Math.cos(turn) * d;
    if (canStand(fx, fz, world)) return [fx, fz];
  }
  return [runtime.x, runtime.z];
}

/** An animal's live spot, without allocating: route legs walked in place. */
function animalSpot(animal: Animal) {
  const out: [number, number] = [0, 0];
  const { route, speed, rest, offset } = animal;
  let cycle = 0;
  for (let i = 0; i < route.length; i++) {
    const a = route[i],
      b = route[(i + 1) % route.length];
    cycle += Math.hypot(b[0] - a[0], b[1] - a[1]) / speed + rest;
  }
  return () => {
    let t = (((wildlifeClock.seconds + offset) % cycle) + cycle) % cycle;
    for (let i = 0; i < route.length; i++) {
      const a = route[i],
        b = route[(i + 1) % route.length];
      const leg = Math.hypot(b[0] - a[0], b[1] - a[1]) / speed;
      if (t <= leg + rest || i === route.length - 1) {
        const u = leg > 0 ? Math.min(t / leg, 1) : 1;
        out[0] = a[0] + (b[0] - a[0]) * u;
        out[1] = a[1] + (b[1] - a[1]) * u;
        return out;
      }
      t -= leg + rest;
    }
    return out;
  };
}

/** A lawn bench's free places (Stanford's left place holds a student), as
 * OutdoorLife's seats: Sit / Stand up. */
function benchSeats(world: FillWorld, i: number, x: number, z: number, turn: number): Interactable[] {
  const out: Interactable[] = [];
  for (const [n, lx] of [-0.42, 0.42].entries()) {
    if (world === "stanford" && n === 0) continue;
    const seat: Seat = {
      id: `fill-bench-${i}-${n}`,
      label: "Bench",
      x: x + lx * Math.cos(turn) + 0.04 * Math.sin(turn),
      z: z - lx * Math.sin(turn) + 0.04 * Math.cos(turn),
      top: FILL_SEAT_TOP,
      face: turn,
    };
    out.push({
      id: seat.id,
      room: `outdoor:${world}`,
      x: seat.x,
      z: seat.z,
      y: seat.top + 0.9,
      reach: 1.7,
      label: seat.label,
      verb: () => (playerSeat.seat === seat ? "Stand up" : "Sit"),
      discover: false,
      kind: "sit",
      use: () => {
        if (playerSeat.seat === seat) {
          [runtime.x, runtime.z] = standSpot(seat, world);
          playerSeat.seat = null;
          return;
        }
        runtime.path = [];
        runtime.target = null;
        sitOn(seat, () => standSpot(seat, world));
        cue("rustle");
      },
    });
  }
  return out;
}

/** Everything in a village with a prompt from this chunk. */
export function fillInteractables(world: FillWorld): Interactable[] {
  const out: Interactable[] = [];
  VILLAGE_FILL[world].forEach(([kind, x, z, turn], i) => {
    if (kind === "bench") {
      out.push(...benchSeats(world, i, x, z, turn));
      return;
    }
    if (kind === "oak" || kind === "palm" || !KINDS[kind]) return;
    const id = `${kind}-${i}`;
    if (kind === "slide")
      out.push(
        item(world, id, kind, x, z, {
          act: () => {
            const [fx, fz] = slideFoot(world, x, z, turn);
            runtime.path = [];
            runtime.target = null;
            runtime.x = fx;
            runtime.z = fz;
          },
        }),
      );
    else if (kind === "frisbee") {
      // The middle of the three players.
      out.push(item(world, id, kind, x + Math.sin(turn) * -0.8, z + Math.cos(turn) * -0.8));
    } else out.push(item(world, id, kind, x, z));
  });
  // The older things that had no prompt.
  if (world === "home")
    for (const [x, z] of BIKE_RACK_SOLIDS.home) out.push(item(world, `old-rack-${x}`, "rack", x, z));
  if (world === "stanford") {
    const [sx, , sz] = campusDistrictScale;
    for (const [lx, lz] of BIKE_RACK_SOLIDS.campus)
      out.push(item(world, `quad-rack-${lx}`, "rack", campus.x - lx * sx, campus.z - (lz * sz + campusDistrictOffsetZ)));
    out.push(item(world, "quad-fountain", "quadFountain", campusFountainWorld[0], campusFountainWorld[1]));
    // The duck pond's near rim (the ducks paddle its middle).
    out.push(item(world, "duck-pond", "duckPond", POND.x + POND.radiusX + 0.9, POND.z));
  }
  animalsInWorld(world).forEach((animal, i) => {
    if (animal.kind === "duck") return;
    const key = `animal-${animal.kind}` as const;
    out.push(item(world, `${key}-${i}`, key, animal.route[0][0], animal.route[0][1], { position: animalSpot(animal) }));
  });
  return out;
}
