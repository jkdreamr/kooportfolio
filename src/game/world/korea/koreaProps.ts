/**
 * Korea's props answer K (core/interactables, the same registry and focus as
 * the seats and Home's garden): the plaza's kiosks, sculpture, busker, floor
 * fountain, bike dock, beds, banners and pigeons, the pocket park's janggi
 * table, vending machines, drinking fountain and bins, the yard's park
 * machines and board, and the heritage corner's pagoda, observatory and
 * pond. Each says a short line (Korean where it fits), plays a sound, and
 * some do something: the jets leap, the pigeons scatter, a drink lands in
 * your hands. Plain data in the plaza's chunk; nothing runs per prop per
 * frame (the focus loop is OutdoorLife's).
 */
import type { Interactable } from "../../core/interactables";
import { useGame } from "../../core/store";
import { cue } from "../../core/audio/cues";
import { carriedIn } from "../../core/carry";
import { PLAZA } from "../../core/koreaPlaza";
import { KOREA_SIGHTS } from "../../core/koreaSights";
import { PARK_MACHINES, YARD_SIGN } from "../../core/workoutStations";
import { useActivities } from "../RegionalActivities";
import { foodIndex, type FoodId } from "./food/foods";

/** What the props set off, read by the plaza's motion (seconds, page clock). */
export const plazaFx = { burst: 0, scatter: [0, 0] };
const now = () => performance.now() / 1000;
const say = (notice: string) => useGame.setState({ notice });
/** Each prop's lines, in turn. */
const turns = new Map<string, number>();
const next = (id: string, lines: readonly string[]) => {
  const i = turns.get(id) ?? 0;
  turns.set(id, i + 1);
  return lines[i % lines.length];
};

type Prop = {
  id: string;
  at: readonly [number, number];
  label: string;
  verb: string;
  lines: readonly string[];
  /** Sound with the line. */
  sound?: Parameters<typeof cue>[0];
  /** Something else that happens. */
  act?: () => void;
  reach?: number;
  y?: number;
};

const drink = (id: FoodId, name: string) => () => {
  const store = useActivities.getState();
  if (carriedIn("korea", store.play)) return say(`Hands full. Finish what you're holding first, then grab a ${name}.`);
  useActivities.setState({ play: { ...store.play, snack: foodIndex(id) } });
  say(`Clunk. A cold ${name} drops into the tray. In hand · drink it with K.`);
};

const { pocket: P } = PLAZA;
const M = PARK_MACHINES;
const S = KOREA_SIGHTS;

export const KOREA_PROPS: readonly Prop[] = [
  // --- the Sejong plaza
  { id: "coffee-kiosk", at: [PLAZA.coffee[0], PLAZA.coffee[1] + 1.3], label: "Coffee kiosk", verb: "Order", sound: "ui-select", lines: ["아이스 아메리카노 하나요! An iced americano: Seoul's order in every season.", "The barista draws a leaf in the foam. 감사합니다!", "Dalgona coffee is sold out. Tomorrow, maybe."] },
  { id: "info-kiosk", at: [PLAZA.info[0], PLAZA.info[1] + 1.2], label: "Tourist information", verb: "Ask", sound: "ui-select", lines: ["안내소: the palace changes its guard at 10 a.m. and 2 p.m.", "Hangul was proclaimed in 1446. That's King Sejong behind you.", "Gwanghwamun Square runs 550 m down Sejong-daero, the city's main boulevard."] },
  { id: "news-kiosk", at: [PLAZA.news[0], PLAZA.news[1] + 1.1], label: "News stand", verb: "Browse", sound: "rustle", lines: ["Today's paper: the cherry blossom front reaches Seoul next week.", "A puzzle magazine, a lottery slip and a pack of gum.", "Baseball scores: the Twins won again."] },
  { id: "ring-sculpture", at: [PLAZA.art[0], PLAZA.art[1] + 1.2], label: "Ring sculpture", verb: "Look", lines: ["Red, blue, white and yellow: the taegeuk's colours, spiralling up.", "Twelve rings, one for each month. Or so the plaque says."] },
  { id: "busker", at: [PLAZA.stage[0] + 1.1, PLAZA.stage[1] - 1.2], label: "Busker's case", verb: "Toss a coin", sound: "ui-confirm", lines: ["Clink. The drummer nods without missing a beat.", "Your coin joins a few 500-won pieces in the case.", "He plays a fill just for you."] },
  { id: "floor-fountain", at: [-18.8, 7.4], label: "Floor fountain", verb: "Splash", sound: "splash", act: () => (plazaFx.burst = now() + 4), lines: ["The jets leap as you step in. Kids squeal somewhere behind you.", "Splash! Your shoes are wet now. Worth it.", "In summer the whole square runs through these."] },
  { id: "bike-dock", at: [PLAZA.dock[0], PLAZA.dock[1] - 1.1], label: "Ttareungyi dock", verb: "Check", sound: "ui-select", lines: ["따릉이: Seoul's green share bikes, named for the bell's ttareung-ttareung.", "Six bikes docked. An hour's pass costs about a thousand won."] },
  { id: "fountain-beds", at: [-18.8 + 3, 5.6 + 1.7], label: "Flower bed", verb: "Smell", sound: "rustle", lines: ["Petunias: sweet, and a little like honey.", "Marigolds, peppery in the sun.", "A bee bumbles off a cosmos."] },
  { id: "statue-beds", at: [-21.5, -0.6], label: "Flower bed", verb: "Smell", sound: "rustle", lines: ["Chrysanthemums, the autumn flower.", "Someone has planted forsythia, Seoul's first yellow of spring."] },
  { id: "banners", at: [PLAZA.lamps[2][0] + 0.9, PLAZA.lamps[2][1]], label: "Festival banners", verb: "Read", lines: ["Seoul Lantern Festival · 서울빛초롱축제, along Cheonggyecheon in November.", "Hi Seoul! The banners change with every festival."] },
  { id: "statue-pigeons", at: [-13.6, -5.1], label: "Pigeons", verb: "Scatter", sound: "flutter", act: () => (plazaFx.scatter[0] = now()), lines: ["Whoosh. They circle the statue once and settle again.", "비둘기! Off they go."] },
  // --- the pocket park
  { id: "park-pigeons", at: [P.pigeons[0] + 1.3, P.pigeons[1] + 0.6], label: "Pigeons", verb: "Scatter", sound: "flutter", act: () => (plazaFx.scatter[1] = now()), lines: ["They lift off, then land right back by the grandmother's rice.", "She tuts at you, smiling."] },
  { id: "janggi", at: [P.janggi[0], P.janggi[1] + 1.1], label: "Janggi table", verb: "Watch a move", sound: "ui-toggle", lines: ["Tak! Green's chariot takes a horse. 장군! Check.", "Janggi: Korean chess. The general stays inside his palace of nine points.", "Red sacrifices an elephant. The onlooker gasps; the players don't.", "The cannon has to jump a piece to move. Han's does, and wins a pawn."] },
  { id: "vending-banana", at: [P.vending[0] - 0.46, P.vending[1] + 1], reach: 1.2, label: "Vending machine", verb: "Buy banana milk", sound: "ui-select", act: drink("banana-milk", "banana milk"), lines: [""] },
  { id: "vending-sikhye", at: [P.vending[0] + 0.46, P.vending[1] + 1], reach: 1.2, label: "Vending machine", verb: "Buy sikhye", sound: "ui-select", act: drink("sikhye", "can of sikhye"), lines: [""] },
  { id: "drinking-fountain", at: [P.fountain[0] - 0.9, P.fountain[1]], label: "Drinking fountain", verb: "Drink", sound: "splash", lines: ["Cold and clean: Seoul's tap water is called Arisu (아리수).", "You take a long sip."] },
  { id: "park-bins", at: [P.bins[0][0] + 0.8, P.bins[0][1] + 0.4], label: "Recycling bins", verb: "Read", lines: ["분리수거: green for cans and bottles, blue for paper. Seoul sorts everything."] },
  // --- the workout yard's machines and board
  { id: "shoulder-wheel", at: [M.shoulder[0], M.shoulder[1] + 1.1], label: "Shoulder wheel", verb: "Turn", sound: "rustle", lines: ["어깨 돌리기: ten turns each way. Your shoulders thank you.", "The wheel clicks round. A grandfather nods approval."] },
  { id: "leg-press", at: [M.legPress[0], M.legPress[1] + 1.2], label: "Leg press", verb: "Push", sound: "rustle", lines: ["다리 밀기: you push the plate out and back. Your own weight is the load.", "Ten slow presses. Easy, then not easy."] },
  { id: "back-stretcher", at: [M.backStretch[0] + 1.1, M.backStretch[1]], label: "Back stretcher", verb: "Stretch", sound: "rustle", lines: ["허리 펴기: you lie back over the arch. Something in your spine pops pleasantly.", "Everything lengthens. You stay a moment longer."] },
  { id: "hula-disc", at: [M.hula[0] - 1.1, M.hula[1]], label: "Hula disc", verb: "Twist", sound: "rustle", lines: ["허리 돌리기: you twist on the disc, hips one way, shoulders the other.", "Round and round. The retiree next door is much faster."] },
  { id: "yard-board", at: [YARD_SIGN[0], YARD_SIGN[1] - 0.9], label: "운동기구 이용안내", verb: "Read", lines: ["How to use the machines: slowly, 10–15 times, and stop if anything hurts.", "Open 06:00–22:00. Please share the machines and wipe them down."] },
  // --- heritage
  { id: "pagoda", at: [S.pagoda.x, S.pagoda.z + 2.4], label: "Seokgatap", verb: "Walk round it", sound: "rustle", lines: ["탑돌이: walking round a pagoda with a wish in mind. You go round once.", "Three storeys of granite, plain and perfectly proportioned."] },
  { id: "observatory", at: [S.cheomseongdae.x + 1.9, S.cheomseongdae.z], label: "Cheomseongdae", verb: "Count the stones", lines: ["You lose count at about two hundred. The guidebooks say 362.", "The window halfway up is where the astronomer climbed in."] },
  { id: "pond", at: [S.pavilion.x, 37.3], label: "Pavilion pond", verb: "Toss a coin", sound: "splash", lines: ["Plip. The carp come to look, then drift off.", "A wish for the pavilion of far-reaching fragrance."] },
];

/** The props as interactables (room `outdoor:korea`, where the seats are). */
export function koreaPropItems(): Interactable[] {
  return KOREA_PROPS.map((p) => ({
    id: `prop-${p.id}`,
    room: "outdoor:korea",
    x: p.at[0],
    z: p.at[1],
    y: p.y ?? 1.6,
    reach: p.reach ?? 1.6,
    label: p.label,
    verb: p.verb,
    kind: "prop",
    use: () => {
      if (p.sound) cue(p.sound);
      p.act?.();
      const line = next(p.id, p.lines);
      if (line) say(line);
    },
  }));
}
