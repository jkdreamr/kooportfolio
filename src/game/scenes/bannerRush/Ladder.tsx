/**
 * The opponent ladder on the Battle tab: eight rungs, weakest at the bottom.
 * Beaten and open rungs can be picked; the next one unlocks on a win.
 */
import { LADDER, TIER_NAMES, rungState, type Profile } from "../../core/bannerRush/meta";
import "./ladder.css";

export function Ladder({ profile, selected, onSelect }: { profile: Profile; selected: number; onSelect: (rung: number) => void }) {
  const rungs = [...LADDER].reverse();
  return (
    <div className="br-ladder" role="radiogroup" aria-label="Opponent ladder">
      {rungs.map((r) => {
        const state = rungState(profile, r.index);
        const locked = state === "locked";
        return (
          <button
            key={r.opponent.id}
            role="radio"
            aria-checked={r.index === selected}
            aria-disabled={locked}
            className={`br-rung ${state}`}
            onClick={() => !locked && onSelect(r.index)}
            title={locked ? "Beat the rung below to unlock" : r.blurb}
          >
            <span className="br-rung-no" aria-hidden="true">
              {r.index + 1}
            </span>
            <span className="br-rung-text">
              <b>{locked ? "Locked" : r.opponent.name}</b>
              <small>
                {TIER_NAMES[r.tier]} · {r.title}
              </small>
            </span>
            <span className="br-rung-mark" aria-label={state === "beaten" ? "Beaten" : locked ? "Locked" : "Open"}>
              {state === "beaten" ? <Check /> : locked ? <Lock /> : null}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** What the picked rung does, one line under the ladder. */
export function RungNote({ rung }: { rung: number }) {
  const r = LADDER[rung];
  return (
    <p className="br-lead">
      <b>{r.opponent.name}</b> ({TIER_NAMES[r.tier]}): {r.blurb}
    </p>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M3 8.5l3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function Lock() {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true">
      <path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="7" width="10" height="8" rx="2" fill="currentColor" />
    </svg>
  );
}
