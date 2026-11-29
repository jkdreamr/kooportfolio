/**
 * Local versus HUD (PLAN_LOCAL_VS §6): two friends, one keyboard, the table
 * turned sideways. Player 1 holds the left half of the field and the left
 * tray, Player 2 the right. Both hands are open. Keyboard only: each player
 * picks a card, walks a cursor on the field and places it. Inputs come from
 * the versus chunk's pads (by key position); nothing here listens to keys.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { CARDS, type CardId } from "../../core/bannerRush/cards";
import { CARD_IDS } from "../../core/bannerRush/cards";
import { GLOW_UNIT } from "../../core/bannerRush/constants";
import { deployOut } from "../../core/bannerRush/field";
import { clockText, refusalText } from "../../core/bannerRush/viewModel";
import type { Pad } from "../../core/localVersus";
import type { VersusApi } from "../../versus";
import { CardArt } from "./cardArt";
import { softName } from "./cardInfo";
import { Callout, Pennants, PhaseBanner, TowerLabels } from "./Hud";
import type { Director } from "./director";
import type { RushRuntime } from "./runtime";
import { useRushHud } from "./store";
import type { RushView } from "./view";
import "./local.css";

const REPEAT_DELAY = 220;
const REPEAT_MS = 125;
/** Own-half home spot and the two bridge mouths, per side. */
const HOME = [
  [8.5, 18.5],
  [8.5, 9.5],
] as const;
const BRIDGE_Y = [15.5, 12.5] as const;

type Hand = { hand: (CardId | null)[]; next: CardId | null; glow: number };
const readHand = (rt: RushRuntime, side: 0 | 1): Hand => {
  const s = rt.state,
    base = side * 8;
  return {
    hand: [0, 1, 2, 3].map((k) => (s.cards[base + k] >= 0 ? (CARD_IDS[s.cards[base + k]] as CardId) : null)),
    next: s.cards[base + 4] >= 0 ? (CARD_IDS[s.cards[base + 4]] as CardId) : null,
    glow: s.glow[side] / GLOW_UNIT,
  };
};

type Cursor = { x: number; y: number; sel: number; dir: number; at: number; msg: string; msgUntil: number };

export function LocalHud({ rt, view, director, api, team }: { rt: RushRuntime; view: RushView; director: Director; api: VersusApi; team: [string, string] }) {
  const seconds = useRushHud((s) => s.seconds);
  const banners = useRushHud((s) => s.banners);
  const phase = useRushHud((s) => s.phase);
  const [hands, setHands] = useState<[Hand, Hand]>(() => [readHand(rt, 0), readHand(rt, 1)]);
  const [sel, setSel] = useState<[number, number]>([-1, -1]);
  const [msg, setMsg] = useState<[string, string]>(["", ""]);
  const cur = useRef<[Cursor, Cursor]>([
    { x: HOME[0][0], y: HOME[0][1], sel: -1, dir: 0, at: 0, msg: "", msgUntil: 0 },
    { x: HOME[1][0], y: HOME[1][1], sel: -1, dir: 0, at: 0, msg: "", msgUntil: 0 },
  ]);

  useEffect(() => {
    view.local = true;
    director.local = true;
    director.hints.cap = director.hints.air = true;
    const pads: [Pad, Pad] = [
      { x: 0, y: 0, a: false, b: false, aDown: false, aUp: false, bDown: false, prev: false, next: false, pick: -1 },
      { x: 0, y: 0, a: false, b: false, aDown: false, aUp: false, bDown: false, prev: false, next: false, pick: -1 },
    ];
    const previews = [view.preview, view.preview2] as const;
    let raf = 0,
      hud = 0,
      sig = "";
    const preview = (side: 0 | 1) => {
      const c = cur.current[side],
        v = previews[side];
      if (c.sel < 0) {
        v.on = false;
        return;
      }
      const r = rt.check(c.sel, c.x, c.y, side);
      if (!v.on || deployOut.x !== v.x || deployOut.y !== v.y) {
        v.fromX = v.on ? v.x : deployOut.x;
        v.fromY = v.on ? v.y : deployOut.y;
        v.stepAt = rt.now;
      }
      v.on = true;
      v.slot = c.sel;
      v.card = rt.state.cards[side * 8 + c.sel];
      v.x = deployOut.x;
      v.y = deployOut.y;
      v.ok = r === 0 || r === 3;
      v.need = r === 3 ? 1 : 0;
    };
    const say = (side: 0 | 1, text: string) => {
      const c = cur.current[side];
      c.msg = text;
      c.msgUntil = performance.now() + 1300;
      setMsg((m) => (side ? [m[0], text] : [text, m[1]]));
    };
    /** One tile on screen. The turned table: up is tile x - 1, right is tile y - 1. */
    const step = (side: 0 | 1, sx: number, sy: number) => {
      const c = cur.current[side];
      const dx = sy,
        dy = -sx;
      let x = Math.max(0.5, Math.min(15.5, c.x + dx)),
        y = Math.max(0.5, Math.min(27.5, c.y + dy));
      if (c.sel >= 0) {
        // Troops and buildings: skip over tiles you cannot use, toward the next legal one.
        for (let n = 0; n < 28; n++) {
          const r = rt.check(c.sel, x, y, side);
          if (r === 0 || r === 3 || (r !== 4 && r !== 5)) break;
          x = Math.max(0.5, Math.min(15.5, x + Math.sign(dx)));
          y = Math.max(0.5, Math.min(27.5, y + Math.sign(dy)));
        }
        const r = rt.check(c.sel, x, y, side);
        if (r !== 0 && r !== 3) return;
      } else if (side === 0 ? y < 14.5 : y > 13.5) return; // no card: stay on your half
      c.x = x;
      c.y = y;
    };
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const now = performance.now();
      const live = !rt.held && rt.state.winner === -2;
      for (const side of [0, 1] as const) {
        const pad = api.read(side, pads[side]);
        if (!live) continue;
        const c = cur.current[side];
        if (pad.pick >= 0) {
          c.sel = c.sel === pad.pick ? -1 : pad.pick;
          director.sfx.play("card", rt.now, side ? 12 : 4, 0.6);
          setSel((s) => (side ? [s[0], c.sel] : [c.sel, s[1]]));
        }
        if (pad.prev) [c.x, c.y] = [3.5, BRIDGE_Y[side]];
        if (pad.next) [c.x, c.y] = [12.5, BRIDGE_Y[side]];
        // Held direction: one step now, then repeats after a beat (our own timer, not the OS's).
        const sx = Math.sign(pad.x),
          sy = Math.sign(pad.y),
          dir = (sx + 2) * 4 + sy + 2;
        if (sx || sy) {
          if (dir !== c.dir) {
            c.dir = dir;
            c.at = now + REPEAT_DELAY;
            step(side, sx, sy);
          } else if (now >= c.at) {
            c.at = now + REPEAT_MS;
            step(side, sx, sy);
          }
        } else c.dir = 0;
        if (pad.aDown && c.sel >= 0) {
          const slot = c.sel;
          const r = rt.deploy(slot, c.x, c.y, side);
          if (r === 0) {
            director.sfx.haptic("tap");
            c.sel = -1;
            setSel((s) => (side ? [s[0], -1] : [-1, s[1]]));
          } else if (r !== 7) {
            const card = CARDS[CARD_IDS[rt.state.cards[side * 8 + slot]]];
            const need = card ? Math.max(1, Math.ceil(card.cost - rt.state.glow[side] / GLOW_UNIT)) : 0;
            say(side, refusalText(rt.reasonName(r), need) || "Not there");
            director.sfx.play("ui-error", rt.now);
          }
        } else if (pad.aDown) say(side, `Pick a card first: ${api.key(side, "pick", 0)}–${api.key(side, "pick", 3)}`);
        if (c.msg && now > c.msgUntil) {
          c.msg = "";
          setMsg((m) => (side ? [m[0], ""] : ["", m[1]]));
        }
        preview(side);
      }
      // Both hands at 10 Hz, re-rendered only when something changed.
      if (now - hud > 100) {
        hud = now;
        const s = rt.state;
        let k = "";
        for (let i = 0; i < 16; i++) k += s.cards[i] + ",";
        k += Math.floor(s.glow[0] / GLOW_UNIT) + "|" + Math.floor(s.glow[1] / GLOW_UNIT);
        if (k !== sig) {
          sig = k;
          setHands([readHand(rt, 0), readHand(rt, 1)]);
        }
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      view.preview.on = view.preview2.on = false;
    };
  }, [rt, view, director, api]);

  const late = seconds <= 10 && phase !== 4;
  return (
    <div className="br-hud br-local" style={{ "--p1": team[0], "--p2": team[1] } as CSSProperties}>
      <div className="br-top br-local-top">
        <span className="br-local-name" data-p={0}>
          <i aria-hidden="true" /> Player 1
        </span>
        <Pennants side={0} count={banners[0]} />
        <div className={`br-timer ${late ? "late" : ""} ${phase === 2 || phase === 3 ? "ot" : ""} ${phase === 1 ? "double" : ""}`} role="timer" aria-label={`${clockText(seconds)} left`}>
          {clockText(seconds)}
        </div>
        <Pennants side={1} count={banners[1]} />
        <span className="br-local-name" data-p={1}>
          Player 2 <i aria-hidden="true" />
        </span>
      </div>
      <Callout />
      <PhaseBanner />
      <TowerLabels />
      {([0, 1] as const).map((side) => (
        <Tray key={side} side={side} hand={hands[side]} selected={sel[side]} msg={msg[side]} api={api} />
      ))}
    </div>
  );
}

function Tray({ side, hand, selected, msg, api }: { side: 0 | 1; hand: Hand; selected: number; msg: string; api: VersusApi }) {
  const k = (b: Parameters<VersusApi["key"]>[1], i?: number) => api.key(side, b, i);
  const glow = Math.floor(hand.glow);
  return (
    <section className="br-local-tray" data-p={side} aria-label={`Player ${side + 1}'s hand`}>
      {msg && (
        <p className="br-local-msg" role="status">
          {msg}
        </p>
      )}
      <div className="br-local-cards">
        <div className="br-local-next" aria-label={hand.next ? `Next: ${CARDS[hand.next].name}` : "No next card"}>
          <small>Next</small>
          {hand.next && <CardArt id={hand.next} />}
        </div>
        {hand.hand.map((id, slot) => {
          const card = id ? CARDS[id] : null;
          const need = card ? Math.max(0, Math.ceil(card.cost - hand.glow)) : 0;
          return (
            <div key={slot} className={`br-local-card ${selected === slot ? "selected" : ""} ${need > 0 ? "poor" : ""}`} aria-label={card ? `${k("pick", slot)}: ${card.name}, cost ${card.cost}${need ? `, need ${need} more Glow` : ""}` : "empty"}>
              <kbd>{k("pick", slot)}</kbd>
              {card && (
                <>
                  <span className="br-local-cost">{card.cost}</span>
                  <CardArt id={id!} />
                  <span className="br-local-cname">{softName(card.name)}</span>
                  {need > 0 && <span className="br-local-need">need {need}</span>}
                </>
              )}
            </div>
          );
        })}
      </div>
      <div className="br-local-glow" aria-label={`Glow ${glow} of 10`}>
        <span style={{ width: `${Math.min(10, hand.glow) * 10}%` }} />
        <b>{glow}</b>
      </div>
      <p className="br-local-keys">
        <kbd>{k("pick", 0)}</kbd>–<kbd>{k("pick", 3)}</kbd> card · <kbd>{k("move")}</kbd> move · <kbd>{k("a")}</kbd> place ·{" "}
        <kbd>{k("prev")}</kbd> <kbd>{k("next")}</kbd> bridges
      </p>
    </section>
  );
}
