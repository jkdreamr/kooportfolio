import { useEffect, type CSSProperties } from "react";
import { LOCAL_KEYS, type PadButton } from "../core/keymap";
import { api } from "./index";
import { glyph } from "./glyphs";
import { useVs, type Corner, type Item, type Row } from "./store";

const HOLD_S = 0.5;
const NAME = ["Player 1", "Player 2"] as const;
const SIDE = ["Left side of the keyboard", "Right side of the keyboard"] as const;

/** Player tag: colour plus a shape (dot for P1, diamond for P2), never colour alone. */
function Tag({ player, long = false }: { player: 0 | 1; long?: boolean }) {
  return (
    <span className="vs-tag" data-p={player}>
      <i aria-hidden="true" />
      {long ? NAME[player] : `P${player + 1}`}
    </span>
  );
}

function Cap({ code, wide = false }: { code: string; wide?: boolean }) {
  useVs((s) => s.keys);
  const on = api.heldCode(code);
  return (
    <kbd className={`vs-cap ${wide ? "wide" : ""}`} data-code={code} data-on={on ? "true" : "false"}>
      {glyph(code)}
    </kbd>
  );
}

function Caps({ player, button, picks }: { player: 0 | 1; button: PadButton | "move"; picks?: number }) {
  const m = LOCAL_KEYS[player];
  if (button === "move")
    return (
      <span className="vs-move">
        <Cap code={m.up[0]} />
        <span>
          <Cap code={m.left[0]} />
          <Cap code={m.down[0]} />
          <Cap code={m.right[0]} />
        </span>
      </span>
    );
  const codes = button === "pick" ? m.pick.slice(0, picks ?? 4) : m[button];
  return (
    <span className="vs-caps">
      {codes.map((c, i) => (
        <span key={c} className="vs-cap-wrap">
          {button !== "pick" && i > 0 && <small>or</small>}
          <Cap code={c} wide={c === "Space" || c === "Enter" || c.startsWith("Shift")} />
        </span>
      ))}
    </span>
  );
}

function PlayerCard({ player, rows }: { player: 0 | 1; rows: readonly Row[] }) {
  const hold = useVs((s) => s.hold[player]);
  const ready = useVs((s) => s.ready[player]);
  const Extra = useVs((s) => s.start?.extra);
  const a = glyph(LOCAL_KEYS[player].a[0]);
  return (
    <section className="vs-player" data-p={player} aria-label={NAME[player]}>
      <header>
        <Tag player={player} long />
        <small>{SIDE[player]}</small>
      </header>
      <dl>
        {rows.map((r) => (
          <div key={r.label}>
            <dt>{r.label}</dt>
            <dd>
              {r.buttons.map((b) => (
                <Caps key={b} player={player} button={b} picks={r.picks} />
              ))}
            </dd>
          </div>
        ))}
      </dl>
      {Extra && <Extra player={player} />}
      <p className="vs-ready" data-ready={ready ? "true" : "false"} style={{ "--hold": hold } as CSSProperties}>
        <span aria-hidden="true" />
        {ready ? "Ready" : `Hold ${a} when you are ready`}
      </p>
    </section>
  );
}

function Card() {
  const start = useVs((s) => s.start);
  const phase = useVs((s) => s.phase);
  const count = useVs((s) => s.count);
  useEffect(() => {
    if (phase !== "card") return;
    let last = performance.now(),
      raf = 0;
    const tick = (t: number) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      const s = useVs.getState();
      const hold: [number, number] = [0, 0],
        ready: [boolean, boolean] = [s.ready[0], s.ready[1]];
      for (const p of [0, 1] as const) {
        hold[p] = ready[p] ? 1 : api.held(p, "a") ? Math.min(1, s.hold[p] + dt / HOLD_S) : 0;
        if (hold[p] >= 1) ready[p] = true;
      }
      if (hold[0] !== s.hold[0] || hold[1] !== s.hold[1] || ready[0] !== s.ready[0] || ready[1] !== s.ready[1]) useVs.setState({ hold, ready });
      if (ready[0] && ready[1]) return api.go();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);
  if (!start) return null;
  return (
    <div className="vs-scrim">
      <div className="vs-card" role="dialog" aria-modal="true" aria-labelledby="vs-title">
        <p className="vs-eyebrow">2 players · same keyboard</p>
        <h2 id="vs-title">{start.title}</h2>
        <p className="vs-rules">{start.rules}</p>
        <div className="vs-players">
          <PlayerCard player={0} rows={start.rows} />
          <PlayerCard player={1} rows={start.rows} />
        </div>
        {start.note && <p className="vs-note">{start.note}</p>}
        <p className="vs-note">Press your keys: each one lights up. If a key does not light while you hold your move keys, use its other key.</p>
        <button className="vs-back" onClick={() => api.end()}>
          Back
        </button>
        {phase === "count" && (
          <div className="vs-count" role="status" aria-live="assertive">
            <b key={count}>{count}</b>
          </div>
        )}
      </div>
    </div>
  );
}

function Legend({ player, items, corner }: { player: 0 | 1; items: readonly Item[]; corner: Corner }) {
  if (!items.length) return null;
  return (
    <div className="vs-legend" data-p={player} data-corner={corner} aria-hidden="true">
      <Tag player={player} />
      {items.map(([k, label]) => (
        <span key={label}>
          <kbd>{k}</kbd> {label}
        </span>
      ))}
    </div>
  );
}

function PlayHud() {
  const start = useVs((s) => s.start);
  const score = useVs((s) => s.score);
  const line = useVs((s) => s.line);
  const legends = useVs((s) => s.legends);
  const phase = useVs((s) => s.phase);
  const blocked = useVs((s) => s.blocked);
  const readyHold = useVs((s) => s.readyHold);
  if (!start || blocked) return null;
  const corners = start.corners ?? ["bl", "br"];
  return (
    <>
      {!start.ownScore && (
        <div className="vs-score" role="status" aria-live="polite" aria-label={`Player 1 ${score[0]}, Player 2 ${score[1]}`}>
          <span data-p={0}>
            <Tag player={0} /> <b>{score[0]}</b>
          </span>
          <span className="vs-dot" aria-hidden="true">
            ·
          </span>
          <span data-p={1}>
            <b>{score[1]}</b> <Tag player={1} />
          </span>
          {line && <small>{line}</small>}
        </div>
      )}
      {phase === "play" && (
        <>
          <Legend player={0} items={legends[0]} corner={corners[0]} />
          <Legend player={1} items={legends[1]} corner={corners[1]} />
        </>
      )}
      {readyHold && (
        <div className="vs-count" role="status">
          <b>Ready</b>
        </div>
      )}
    </>
  );
}

function Result() {
  const r = useVs((s) => s.result);
  const locked = useVs((s) => s.locked);
  const tally = useVs((s) => (s.start ? s.tally[s.start.game] : undefined)) ?? [0, 0];
  if (!r) return null;
  return (
    <div className="vs-scrim">
      <section className="vs-card vs-result" data-p={r.winner ?? undefined} aria-labelledby="vs-win" data-locked={locked ? "true" : "false"}>
        <p className="vs-eyebrow">2 players · same keyboard</p>
        <h2 id="vs-win">{r.winner === null ? "Draw" : `${NAME[r.winner]} wins`}</h2>
        <p className="vs-big">{r.score}</p>
        {r.detail && <p className="vs-rules">{r.detail}</p>}
        <p className="vs-tally" aria-label={`This sitting: Player 1 ${tally[0]}, Player 2 ${tally[1]}`}>
          <Tag player={0} /> {tally[0]} · <Tag player={1} /> {tally[1]}
        </p>
        <div className="vs-actions">
          <button className="vs-primary" tabIndex={locked ? -1 : 0} aria-disabled={locked} onClick={() => !locked && api.rematch()}>
            Rematch
          </button>
          <button tabIndex={locked ? -1 : 0} aria-disabled={locked} onClick={() => !locked && api.end()}>
            Back
          </button>
        </div>
      </section>
    </div>
  );
}

export function Overlay() {
  const phase = useVs((s) => s.phase);
  const colours = useVs((s) => s.colours);
  const onCard = useVs((s) => s.cardCount);
  const count = useVs((s) => s.count);
  if (phase === "idle") return null;
  return (
    <div className="vs-root" style={{ "--p1": colours[0], "--p2": colours[1] } as CSSProperties}>
      {(phase === "card" || (phase === "count" && onCard)) && <Card />}
      {phase === "count" && !onCard && (
        <div className="vs-count" role="status" aria-live="assertive">
          <b key={count}>{count}</b>
        </div>
      )}
      {(phase === "play" || phase === "result") && <PlayHud />}
      {phase === "result" && <Result />}
    </div>
  );
}
