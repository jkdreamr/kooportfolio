import { useState } from "react";
import type { LookMode } from "../core/lookPrefs";
import { loadLookPrefs, setLookPrefs } from "../core/lookPrefsStore";

const MODES: readonly [LookMode, string][] = [
  ["auto", "Auto"],
  ["follow", "Steer with the mouse"],
  ["lock", "Locked (Esc releases)"],
];

/** Settings › Walk view: look mode, sensitivity, invert (lazy; same markup
 * as the sound group). Touch devices see only sensitivity and invert. */
export default function LookSettings() {
  const [prefs, setPrefs] = useState(() => ({ ...loadLookPrefs() }));
  const update = (next: Parameters<typeof setLookPrefs>[0]) => setPrefs({ ...setLookPrefs(next) });
  const fine =
    typeof matchMedia === "function" && matchMedia("(hover: hover) and (pointer: fine)").matches;
  const index = Math.max(0, MODES.findIndex(([mode]) => mode === prefs.mode));
  return (
    <div className="sound-settings" role="group" aria-label="Walk view">
      {fine && (
        <button
          className="setting-row"
          aria-label={`Walk view look: ${MODES[index][1]}. Press to change.`}
          onClick={() => update({ mode: MODES[(index + 1) % MODES.length][0] })}
        >
          <span>Walk view look</span>
          <b>{MODES[index][1]}</b>
        </button>
      )}
      <label className="setting-slider">
        <span>Look speed</span>
        <input
          type="range"
          min={0.4}
          max={2}
          step={0.1}
          value={prefs.sensitivity}
          aria-valuetext={`${prefs.sensitivity.toFixed(1)}×`}
          onChange={(event) => update({ sensitivity: Number(event.target.value) })}
        />
        <output aria-hidden="true">{prefs.sensitivity.toFixed(1)}</output>
      </label>
      <button
        className="setting-row"
        aria-pressed={prefs.behind}
        onClick={() => update({ behind: !prefs.behind })}
      >
        <span>Camera follows behind</span>
        <b>{prefs.behind ? "On" : "Off"}</b>
      </button>
      <button
        className="setting-row"
        aria-pressed={prefs.invert}
        onClick={() => update({ invert: !prefs.invert })}
      >
        <span>Invert up / down</span>
        <b>{prefs.invert ? "On" : "Off"}</b>
      </button>
    </div>
  );
}
