import {
  createContext,
  Suspense,
  lazy,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { runtime, useGame, walkTo, type Scene } from "../core/store";
import { keys, touch } from "../core/input";
import { usePresence, type PresenceState } from "./motion";
import { useGlassMode, useHudReveal } from "./hudStage";
import { FirstSteps, useHintLearning, useHints } from "./FirstSteps";
import { WelcomeCard, useWelcome } from "./WelcomeCard";
import { DoorTransition } from "./DoorTransition";
import { useStage } from "../../stage/contract";
import { BasketballHud, BoathouseRaceSelect, GolfHud, RowingHud } from "../scenes/lazyModes";
import { Joystick } from "./Joystick";
import { Icon } from "./Icon";
import { destinationsInWorld, doors, isInterior } from "../core/world";
import { WORLDS } from "../core/worlds";
import { profile } from "../../content/profile";
import { ownerLinkGroups } from "../../content/links";
import { WorldLabels } from "../world/Labels";
import { roomFor } from "../core/room";
import { gymStation } from "../core/gymStations";
import { endGameMode, useGameMode } from "../core/gameMode";
import { SKATE_EXIT } from "../core/skate";
import { RoomStory } from "./RoomStory";
import { exitWalkStarted, requestExit, useExitIntent } from "../core/doorway";
import { usePresented } from "../engine/presented";
import { startIdlePrewarm } from "../engine/prewarm";
import type { PlaceId } from "../core/world";
import { npcName } from "../core/npcState";
import { TravelMap } from "./TravelMap";
import { useLaunchers } from "../core/launchers";
import { gameSpotFor } from "../core/gameSpots";
import { GameSpotLabel } from "./GameSpotLabel";
import { cue } from "../core/audio/cues";
import {
  isMuteKey,
  setSoundPrefs,
  takeSoundHint,
  toggleMute,
  useEffectsLevel,
  useMusicLevel,
  useMuted,
} from "./soundPrefs";
import { showToast, useToasts, TOAST_MAX, toastLeaving } from "./toasts";
import { attachUiSounds } from "./uiSounds";
import { closeListen, ListenTabs, openListen, useListen } from "./ListenPanel";
import { restoreFocus, trapTab } from "./focusTrap";
import { ResultCard } from "./ResultCard";
import { PassportPanel, openPassport, usePassportAnnouncer, usePassportKey } from "./Passport";
import { DailyChip } from "./DailyChip";
import { CarryHud } from "./CarryHud";
import { InteractPrompt, RoomFinds } from "./InteractPrompt";
import { exposeQa, qaEnabled } from "../../stage/qa";
import { useLandmarkReading } from "../core/landmarkReading";
import { KeyHint } from "./KeyHint";
import { glyph, useWalkHand } from "../core/keymap";
const LandmarkCard = lazy(() => import("./LandmarkCard"));
const LookSettings = lazy(() => import("./LookSettings"));

/** QA builds only: how often the HUD commits (C11 measures it). */
let hudCommits = 0;
exposeQa({ hudCommits: () => hudCommits });

/** Optional numbers a game may put on its result (score, unit, new best). */
function resultScore(result: unknown) {
  const r = (result ?? {}) as { score?: unknown; unit?: unknown; best?: unknown };
  return {
    score: typeof r.score === "number" && Number.isFinite(r.score) ? r.score : undefined,
    unit: typeof r.unit === "string" ? r.unit : undefined,
    best: r.best === true,
  };
}

const PresencePhase = createContext<PresenceState>("enter");
/** Keeps a panel mounted for its exit, replaying its last content. */
function Presence({ show, children }: { show: boolean; children: ReactNode }) {
  const { mounted, phase } = usePresence(show);
  const latched = useRef<ReactNode>(null);
  if (show) latched.current = children;
  if (!mounted) return null;
  return (
    <PresencePhase.Provider value={phase}>
      {show ? children : latched.current}
    </PresencePhase.Provider>
  );
}
/** The Cognition office desk: exactly these four (owner, round 3). */
const DESK_LINKS = [
  ["Cognition", "https://cognition.ai"],
  ["Open positions", "https://cognition.ai/careers"],
  ["Josh on X", "https://x.com/joshuaykoo"],
  ["Email Josh", "mailto:joskoo@stanford.edu"],
] as const;

function Modal({
  title,
  eyebrow,
  children,
  close,
  className,
}: {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
  close: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const phase = useContext(PresencePhase);
  useEffect(() => {
    const old = document.activeElement as HTMLElement | null;
    const root = ref.current;
    root?.focus();
    const handler = (e: KeyboardEvent) => {
      // Only the topmost modal traps (an exiting one is inert).
      if (root && !root.closest("[inert]")) trapTab(root, e);
    };
    document.addEventListener("keydown", handler);
    return () => {
      document.removeEventListener("keydown", handler);
      // A1: never pull focus out of a modal that opened meanwhile (Listen).
      restoreFocus(root, old);
    };
  }, []);
  return (
    <div className="modal-scrim" data-phase={phase} inert={phase === "exit"}>
      <div
        className={className ? `game-modal ${className}` : "game-modal"}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        ref={ref}
        onKeyDown={(event) => {
          if (event.key === " ") event.stopPropagation();
        }}
      >
        <button
          className="close-button"
          aria-label="Close dialog"
          onClick={close}
        >
          <Icon name="close" />
        </button>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2 id={titleId}>{title}</h2>
        {children}
      </div>
    </div>
  );
}
/**
 * Visual quality is a preference for the next visit, not a live switch:
 * changing tier at runtime would recompile every shader mid-session (the one
 * hitch the engine is built to avoid). The engine reads "stage-tier" once,
 * when it picks the tier during warmup; "Auto" lets it detect.
 */
const QUALITY_KEY = "stage-tier";
const QUALITY_STEPS = ["auto", "high", "medium", "low"] as const;
type QualityChoice = (typeof QUALITY_STEPS)[number];
const QUALITY_NAMES: Record<QualityChoice, string> = {
  auto: "Automatic",
  high: "Full detail",
  medium: "Balanced",
  low: "Low power",
};
function readQuality(): QualityChoice {
  try {
    const stored = localStorage.getItem(QUALITY_KEY);
    return (QUALITY_STEPS as readonly string[]).includes(stored ?? "")
      ? (stored as QualityChoice)
      : "auto";
  } catch {
    return "auto";
  }
}
function QualitySetting() {
  const tier = useStage((s) => s.tier);
  const [loaded] = useState(readQuality);
  const [choice, setChoice] = useState(readQuality);
  const pending = choice !== loaded;
  return (
    <>
      <button
        className="setting-row"
        aria-describedby={pending ? "quality-pending" : undefined}
        onClick={() => {
          const next =
            QUALITY_STEPS[(QUALITY_STEPS.indexOf(choice) + 1) % QUALITY_STEPS.length];
          setChoice(next);
          try {
            if (next === "auto") localStorage.removeItem(QUALITY_KEY);
            else localStorage.setItem(QUALITY_KEY, next);
          } catch {
            /* Storage blocked: the choice lasts only for this panel. */
          }
        }}
      >
        <span>Visual quality</span>
        <b>
          {QUALITY_NAMES[choice]}
          {choice === "auto" && tier && !pending
            ? ` · ${QUALITY_NAMES[tier]}`
            : ""}
        </b>
      </button>
      {pending && (
        <p className="setting-pending" id="quality-pending" role="status">
          Applies the next time the village opens.{" "}
          <button type="button" onClick={() => location.reload()}>
            Reload now
          </button>
        </p>
      )}
    </>
  );
}
/** Notices that must stay until read (a save conflict, blocked storage). */
const stickyNotice = (text: string) =>
  text.includes("Another tab") ||
  text.includes("storage") ||
  text.includes("saved file");
/** Toasts, bottom-centre: at most two, 10 s each, paused while hovered or
 * focused; they slide and fade up out (a plain fade with reduced motion). */
function ToastStack() {
  const toasts = useToasts((s) => s.toasts);
  const { dismiss, setPaused, tick } = useToasts.getState();
  const live = toasts.some((t) => !t.sticky);
  useEffect(() => {
    if (!live) return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      tick(now - last);
      last = now;
    }, 100);
    return () => window.clearInterval(timer);
  }, [live, tick]);
  useEffect(() => {
    if (!toasts.length) setPaused(false);
  }, [toasts.length, setPaused]);
  if (!toasts.length) return null;
  return (
    <div
      className="toast-stack"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {toasts.slice(-TOAST_MAX).map((toast) => (
        <div
          key={toast.id}
          className="game-toast"
          role="status"
          data-phase={toastLeaving(toast) ? "exit" : undefined}
        >
          <span>{toast.text}</span>
          <button
            aria-label="Dismiss notification"
            onClick={() => dismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
/** Mirrors the store's single `notice` into the toast stack, and clears it
 * when its toast leaves, so the rest of the game sees it as read. */
function useNoticeToasts(notice: string) {
  useEffect(() => {
    if (!notice) return;
    showToast(notice, { sticky: stickyNotice(notice) });
    cue("toast");
    return useToasts.subscribe((state) => {
      if (
        !state.toasts.some((t) => t.text === notice) &&
        useGame.getState().notice === notice
      )
        useGame.setState({ notice: "" });
    });
  }, [notice]);
}
/**
 * M mutes anywhere outside a text field. The first time the HUD appears in
 * this browser, say so: a toast with the key on a keyboard, a callout on the
 * header button on touch (no key there).
 */
function useSoundShortcut(hudShown: boolean) {
  const [touchHint, setTouchHint] = useState(false);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (!isMuteKey(event)) return;
      const shell = document.querySelector(".game-shell");
      if (!shell?.isConnected) return;
      toggleMute();
      cue("ui-toggle");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    if (!hudShown) return;
    // A beat after the world appears, so the hint is not lost in the reveal.
    const timer = window.setTimeout(() => {
      if (!takeSoundHint()) return;
      const muted = useGame.getState().muted;
      if (window.matchMedia?.("(pointer: coarse)").matches) setTouchHint(true);
      else
        showToast(
          muted
            ? "Sound is off · press M for sound"
            : "Sound is on · press M to mute",
        );
      cue("toast");
    }, 600);
    return () => window.clearTimeout(timer);
  }, [hudShown]);
  useEffect(() => {
    if (!touchHint) return;
    const timer = window.setTimeout(() => setTouchHint(false), 4000);
    return () => window.clearTimeout(timer);
  }, [touchHint]);
  return touchHint;
}
/** Master switch and the two levels, as in Settings. */
function SoundSettings() {
  const muted = useMuted();
  const music = useMusicLevel();
  const effects = useEffectsLevel();
  return (
    <div className="sound-settings" role="group" aria-label="Sound">
      <button
        className="setting-row"
        aria-pressed={!muted}
        onClick={() => setSoundPrefs({ muted: !muted })}
      >
        <span>Sound</span>
        <b>{muted ? "Off" : "On"}</b>
      </button>
      {(
        [
          ["Music", music, "music"],
          ["Effects", effects, "effects"],
        ] as const
      ).map(([label, value, key]) => (
        <label key={key} className="setting-slider" data-muted={muted || undefined}>
          <span>{label}</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={value}
            aria-valuetext={`${value}%`}
            onChange={(event) =>
              setSoundPrefs({ [key]: Number(event.target.value) })
            }
          />
          <output aria-hidden="true">{value}</output>
        </label>
      ))}
      {muted && (
        <p className="setting-pending">Levels apply when sound is on.</p>
      )}
    </div>
  );
}
/** First focusable, visible control of the room's own UI (its "Play …"
 * launcher). Room panels render through drei <Html> into the canvas
 * container, which precedes the HUD in the DOM. */
function roomPrimary(shell: Element) {
  for (const button of shell.querySelectorAll<HTMLElement>(
    ".interior-launchers button:not([disabled]), .stage-canvas button:not([disabled])",
  ))
    if (
      button.getClientRects().length > 0 &&
      !button.closest('[hidden], [inert], [aria-hidden="true"]')
    )
      return button;
  return null;
}
/** The element the room Tab order last moved focus to (see useSceneFocus). */
let tabSpine: Element | null = null;
/**
 * Keyboard-only reliability across scene changes:
 * - `data-scene-ready="<scene>"` on `.game-shell` once the requested scene is
 *   on screen and the HUD is interactive (tests wait on it, not on timers);
 * - entering a room focuses its heading, returning outside focuses the shell,
 *   so Tab never restarts from the top of the page after the HUD remounts;
 * - inside a room, Tab runs Exit → the room's "Play …" → the story card.
 *   Room panels live in the canvas container before the HUD, so that order
 *   cannot come from the DOM alone.
 */
function useSceneFocus(hudShown: boolean) {
  const presented = usePresented((s) => s.scene);
  const scene = useGame((s) => s.scene);
  const ready = hudShown && presented === scene;
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".game-shell");
    if (!shell) return;
    if (ready) shell.dataset.sceneReady = presented;
    else delete shell.dataset.sceneReady;
  }, [ready, presented]);
  useEffect(
    () => () => {
      const shell = document.querySelector<HTMLElement>(".game-shell");
      if (shell) delete shell.dataset.sceneReady;
    },
    [],
  );
  const focused = useRef(presented);
  useEffect(() => {
    if (!ready || focused.current === presented) return;
    focused.current = presented;
    const frame = requestAnimationFrame(() => {
      const shell = document.querySelector<HTMLElement>(".game-shell");
      if (!shell) return;
      const active = document.activeElement;
      // Never steal focus a room's own UI or a text field took for itself.
      if (
        active &&
        active !== document.body &&
        active.isConnected &&
        (!shell.contains(active) ||
          active.closest(".stage-canvas, input, textarea, select, dialog, .modal-scrim"))
      )
        return;
      tabSpine = null;
      if (presented === "hub") {
        if (!shell.hasAttribute("tabindex")) shell.tabIndex = -1;
        shell.focus({ preventScroll: true });
      } else
        shell
          .querySelector<HTMLElement>(".interior-title")
          ?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, presented]);
  useEffect(() => {
    const tab = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || e.altKey || e.ctrlKey || e.metaKey) return;
      const g = useGame.getState();
      if (
        !isInterior(g.scene) ||
        usePresented.getState().scene !== g.scene ||
        g.overlayLocked ||
        g.paused ||
        g.panel !== "none" ||
        useListen.getState().open
      )
        return;
      const shell = document.querySelector<HTMLElement>(".game-shell");
      if (!shell) return;
      const exit = shell.querySelector<HTMLElement>(".back-link");
      const heading = shell.querySelector(".interior-title");
      const play = roomPrimary(shell);
      const story = shell.querySelector<HTMLElement>(
        ".room-story:not([hidden]) button",
      );
      const active = document.activeElement;
      let next: HTMLElement | null = null;
      if (!e.shiftKey) {
        if (!active || active === document.body || active === shell || active === heading)
          next = exit;
        else if (active === exit) next = play;
        else if (active === play && tabSpine === play) next = story;
      } else if (active === play && tabSpine === play) next = exit;
      else if (active === story && tabSpine === story) next = play;
      if (!next) return;
      e.preventDefault();
      tabSpine = next;
      next.focus();
    };
    window.addEventListener("keydown", tab, true);
    return () => window.removeEventListener("keydown", tab, true);
  }, []);
}
/**
 * The room's games, from the launcher registry, inside the interior header:
 * the first is the primary action, the rest are quiet. Hidden while a game
 * is running so nothing can start twice.
 */
function RoomLaunchers({ scene }: { scene: Scene }) {
  const launchers = useLaunchers(scene);
  const playing = useGameMode((s) => !!s.active);
  const spot = gameSpotFor(scene);
  const atRace = useGame((s) => s.near === "race");
  if (!launchers.length && spot?.walk && !playing && !atRace)
    return (
      <div className="interior-launchers">
        <button
          type="button"
          className="launcher is-primary"
          onClick={() => walkTo(spot.x, spot.z + 0.6)}
        >
          Go to {spot.title}
        </button>
        <span className="launcher-hint">Walk to the glowing circle to play</span>
      </div>
    );
  if (!launchers.length || playing) return null;
  return (
    <div className="interior-launchers">
      {launchers.map((launcher, index) => (
        <button
          key={launcher.id}
          type="button"
          className={index === 0 ? "launcher is-primary" : "launcher"}
          disabled={!!launcher.disabled}
          onClick={() => launcher.start()}
        >
          {launcher.label}
          {launcher.disabled && <small> · {launcher.disabled}</small>}
          {launcher.hint && (
            <kbd className="keyboard-hint" aria-hidden="true">
              {launcher.hint}
            </kbd>
          )}
        </button>
      ))}
    </div>
  );
}
/**
 * The links hub: the one place to find everything of Josh's beyond this
 * world. Opened from "Josh" in the dock and from each world's bulletin
 * board. Every link comes from src/content/links.ts.
 */
function JoshLinks() {
  return (
    <div className="josh-links">
      <p className="josh-bio">{profile.bio}</p>
      <a className="josh-email" href={`mailto:${profile.email}`}>
        {profile.email}
      </a>
      {ownerLinkGroups().map((group) => (
        <section
          key={group.id}
          className={`josh-group josh-group--${group.id}`}
          aria-labelledby={`josh-group-${group.id}`}
        >
          <h3 id={`josh-group-${group.id}`}>{group.title}</h3>
          {group.id === "music" && (
            <button
              type="button"
              className="josh-listen"
              onClick={() => {
                useGame.setState({ panel: "none" });
                openListen();
              }}
            >
              <span>Listen here</span>
              <span className="josh-link-note">
                every SoundCloud track, Spotify and the Fairytale video
              </span>
            </button>
          )}
          <ul>
            {group.links.map((link) => (
              <li key={link.id}>
                <a href={link.url} target="_blank" rel="noreferrer">
                  <span className="josh-link-label">{link.label}</span>
                  {link.note && (
                    <span className="josh-link-note">{link.note}</span>
                  )}
                  <span className="josh-link-arrow" aria-hidden="true">
                    ↗
                  </span>
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
/** "Saved locally", with one soft pulse each time the save changes. */
function SaveIndicator() {
  const save = useGame((s) => s.save);
  const first = useRef(save);
  const [pulse, setPulse] = useState(0);
  useEffect(() => {
    if (save === first.current) return;
    setPulse((n) => n + 1);
  }, [save]);
  return (
    <span className="save-indicator" key={pulse} data-pulse={pulse > 0 || undefined}>
      <i aria-hidden="true" /> Saved locally
    </span>
  );
}
/** Keeps `--dock-clear` (viewport bottom to the dock's top edge) on the
 * shell, so modals and toasts can sit above the dock instead of over it. */
function useDockClearance(active: boolean) {
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".game-shell");
    if (!shell) return;
    if (!active) {
      shell.style.removeProperty("--dock-clear");
      return;
    }
    const dock = shell.querySelector<HTMLElement>(".world-toolbar");
    if (!dock) return;
    const measure = () => {
      const top = dock.getBoundingClientRect().top;
      const bottom = shell.getBoundingClientRect().bottom;
      if (top > 0) shell.style.setProperty("--dock-clear", `${Math.round(bottom - top)}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(dock);
    observer.observe(shell);
    return () => {
      observer.disconnect();
      shell.style.removeProperty("--dock-clear");
    };
  }, [active]);
}
export function Hud({ interact }: { interact: () => void }) {
  const walkArrows = useWalkHand((s) => s.arrows);
  const pendingExit = useRef<Scene | null>(null);
  const gameMode = useGameMode((s) => s.active?.id);
  const hudMotion = useHudReveal();
  const glass = useGlassMode();
  const hints = useHints();
  useHintLearning();
  // The shell carries the HUD's motion and glass state so siblings outside
  // .game-ui (zoom + time card, NPC dialog, scene panes) follow it too.
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".game-shell");
    if (!shell) return;
    shell.dataset.hudMotion = hudMotion;
    shell.dataset.glass = glass;
  }, [hudMotion, glass]);
  useEffect(
    () => () => {
      const shell = document.querySelector<HTMLElement>(".game-shell");
      if (!shell) return;
      delete shell.dataset.hudMotion;
      delete shell.dataset.glass;
    },
    [],
  );
  useEffect(() => {
    const shell = document.querySelector(".game-shell");
    if (!shell) return;
    const sync = () => {
      const overlayLocked = !!shell.querySelector(
        '[data-interior-game-open="true"], .go-card-open, .writing-modal, .theater-dialog, .listen-modal',
      );
      if (overlayLocked === useGame.getState().overlayLocked) return;
      keys.clear();
      touch.x = touch.z = 0;
      runtime.path = [];
      runtime.target = null;
      runtime.moving = false;
      useGame.setState({ overlayLocked });
    };
    const observer = new MutationObserver(sync);
    observer.observe(shell, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ["class", "data-interior-game-open"],
    });
    sync();
    return () => {
      observer.disconnect();
      useGame.setState({ overlayLocked: false });
    };
  }, []);
  // Delegated interface sounds: hover (mouse), keyboard focus at half gain,
  // and a cue per kind of click (see uiSounds.ts).
  useEffect(() => {
    const shell = document.querySelector<HTMLElement>(".game-shell");
    return shell ? attachUiSounds(shell, cue) : undefined;
  }, []);
  // Idle shader prewarm for rooms and game stages (by proxy, never mounted).
  useEffect(() => startIdlePrewarm(), []);
  const g = useGame();
  const leaving = useExitIntent(g.scene);
  useSceneFocus(hudMotion !== "hidden");
  const welcomePending = useWelcome(hudMotion === "shown");
  useEffect(() => {
    if (pendingExit.current && pendingExit.current !== g.scene)
      pendingExit.current = null;
    if (!g.overlayLocked && pendingExit.current === g.scene) {
      const frame = requestAnimationFrame(() => {
        const exit =
          g.scene === "skate" ? SKATE_EXIT : [0, roomFor(g.scene).doorZ];
        walkTo(exit[0], exit[1]);
        exitWalkStarted();
        pendingExit.current = null;
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [g.overlayLocked, g.scene]);
  const hub = g.scene === "hub",
    interior = isInterior(g.scene),
    game = g.scene === "rowing" || g.scene === "basketball" || g.scene === "golf";
  useDockClearance(hub);
  const closePanel = () => useGame.setState({ panel: "none" });
  const reading = useLandmarkReading((s) => s.id);
  // A quiet glass tick when a panel opens or closes (silent while muted).
  const lastPanel = useRef(g.panel);
  useEffect(() => {
    const from = lastPanel.current;
    lastPanel.current = g.panel;
    if (from === g.panel || g.panel === "npc" || from === "npc") return;
    if (from === "none") cue("ui-open");
    else if (g.panel === "none") cue("ui-close");
  }, [g.panel]);
  const nearDoor =
    hub && !!g.near && doors.some((door) => door.id === g.near);
  useEffect(() => {
    if (qaEnabled()) hudCommits++;
  });
  useNoticeToasts(g.notice);
  usePassportAnnouncer();
  usePassportKey();
  const listenOpen = useListen((s) => s.open);
  // The panel belongs to the village; leaving the scene closes it.
  useEffect(() => closeListen, [g.scene]);
  // The first-visit sound hint waits until the world is actually on screen
  // (HUD revealed and the scene presented), so it is never spent unseen.
  const presentedScene = usePresented((s) => s.scene);
  const soundTouchHint = useSoundShortcut(
    hudMotion === "shown" && presentedScene === g.scene,
  );
  return (
    <div
      className={`game-ui scene-${g.scene} world-${g.world}${g.traveling ? " is-traveling" : ""}${g.paused ? " is-paused" : ""}`}
      data-game-mode={gameMode}
      data-hud-motion={hudMotion}
      inert={hudMotion === "hidden"}
      aria-hidden={hudMotion === "hidden" || undefined}
    >
      <DoorTransition />
      <header className="game-header">
        <a className="game-brand" href="/">
          <div>
            <b>
              joshuakoo<span>.xyz</span>
            </b>
          </div>
        </a>
        <div className="resources">
          <button
            className="icon-button sound-button"
            aria-label={g.muted ? "Unmute sound" : "Mute sound"}
            aria-keyshortcuts="M"
            title={g.muted ? "Sound on (M)" : "Mute (M)"}
            data-cue="ui-toggle"
            onClick={toggleMute}
          >
            <Icon name={g.muted ? "muted" : "sound"} />
          </button>
          {soundTouchHint && (
            <span className="sound-touch-hint" role="status">
              {g.muted ? "Tap for sound" : "Sound on · tap to mute"}
            </span>
          )}
          <button
            className="icon-button"
            aria-label="Pause game"
            onClick={() => useGame.setState({ paused: true })}
          >
            <Icon name="pause" />
          </button>
        </div>
      </header>
      {hub && <WorldLabels />}
      {hub && <span className="world-name">{WORLDS[g.world].name}</span>}
      {hub && !gameMode && <DailyChip />}
      {hub && !gameMode && <CarryHud />}
      {interior && (
        <div className="interior-intro">
          <div className="interior-heading interior-bar">
            {/* One glass bar: Exit, the room name, then the room's games.
                The heading takes focus on entry (tabIndex -1); the Exit
                button still reads first visually (grid placement). */}
            <h1 tabIndex={-1} className="interior-title">
              {g.scene === "secret"
                ? "Hoover vault"
                : g.scene === "subway"
                ? <>Subway · <span style={{ whiteSpace: "nowrap" }}>지하철 5</span></>
                : doors.find((door) => door.id === g.scene)?.name}
            </h1>
            <button
              className={`back-link${!hints.exited ? " is-coached" : ""}${leaving ? " is-leaving" : ""}`}
              onClick={() => {
                keys.clear();
                touch.x = touch.z = 0;
                pendingExit.current = g.scene;
                // One step: walk to the mat and leave on arrival (no E).
                requestExit(g.scene);
                window.dispatchEvent(new Event("interior-game-close"));
                if (!useGame.getState().overlayLocked) {
                  const exit =
                    g.scene === "skate"
                      ? SKATE_EXIT
                      : [0, roomFor(g.scene).doorZ];
                  walkTo(exit[0], exit[1]);
                  exitWalkStarted();
                  pendingExit.current = null;
                }
              }}
            >
              <span aria-live="polite">{leaving ? "Leaving…" : "← Exit"}</span>
            </button>
            <RoomFinds scene={g.scene} />
            <RoomLaunchers scene={g.scene} />
          </div>
          <RoomStory
            key={g.scene}
            scene={g.scene as PlaceId}
            hidden={g.paused || g.panel !== "none" || g.near === "exit"}
          />
        </div>
      )}
      {interior && <GameSpotLabel />}
      <Suspense fallback={null}>
        {g.scene === "rowing" && <RowingHud />}
        {g.scene === "golf" && <GolfHud />}
        {g.scene === "basketball" && (
          <BasketballHud hidden={g.paused || g.panel !== "none"} />
        )}
      </Suspense>
      {(hub || interior) &&
        g.panel !== "npc" &&
        !g.overlayLocked && (
          <>
            <div
              className={`context-action ${g.scene === "stadium" ? "context-action--stadium" : ""} ${g.near ? "visible" : ""}${nearDoor ? " is-door" : ""}${nearDoor && !hints.entered ? " is-coached" : ""}`}
              data-action={g.near ?? undefined}
              style={{ zIndex: 20 }}
            >
              <div>
                <strong>
                  {g.near === "hoover-key"
                    ? "Small key"
                    : g.near === "hoover-door"
                      ? "Hoover Tower"
                      : g.near === "stash"
                        ? "Stash"
                        : g.near === "golf"
                          ? "Golf course"
                          : g.near === "photo"
                          ? "Photo booth"
                          : g.near === "stargazing"
                            ? "Telescope"
                            : g.near === "exit"
                              ? "Exit"
                              : g.near === "race"
                                ? "Coxswain Regatta"
                                : g.near === "read"
                                  ? "Meet Joshua"
                                  : g.near === "desk"
                                    ? "Desk"
                                    : g.near.startsWith("gym:")
                                      ? gymStation(g.near.slice(4))?.name
                                      : g.near === "npc"
                                        ? npcName()
                                        : doors.find((d) => d.id === g.near)
                                            ?.name}
                </strong>
              </div>
              <button
                key={g.near ?? "none"}
                onClick={interact}
                onPointerDown={(event) => {
                  if (g.near === "photo") event.stopPropagation();
                }}
                onKeyDown={(event) => {
                  if (
                    (g.near === "stargazing" || g.near === "photo") &&
                    event.key === " "
                  )
                    event.stopPropagation();
                }}
              >
                <KeyHint action="interact" />
                {g.near === "hoover-key"
                  ? "Take"
                  : g.near === "hoover-door"
                    ? "Unlock"
                    : g.near === "stash"
                      ? "Collect"
                      : g.near === "golf"
                        ? "Play golf"
                        : g.near === "photo"
                        ? "Photo"
                        : g.near === "stargazing"
                          ? "Look"
                          : g.near === "exit"
                            ? "Exit"
                            : g.near === "race"
                              ? "Race"
                              : g.near === "read"
                                ? "Read"
                                : g.near === "desk"
                                  ? "Open"
                                  : g.near.startsWith("gym:")
                                    ? "Train"
                                    : g.near === "npc"
                                      ? "Talk"
                                      : "Enter"}{" "}
                <Icon name="arrow" size={17} />
              </button>
            </div>
            {(interior || hub) && <InteractPrompt near={g.near} />}
            {g.panel === "none" && !g.overlayLocked && !g.traveling && (
              <Joystick />
            )}
            {hub && (
              <FirstSteps
                active={
                  hudMotion === "shown" &&
                  !welcomePending &&
                  g.panel === "none" &&
                  !g.paused &&
                  !g.traveling &&
                  !g.notice &&
                  !g.near
                }
              />
            )}
          </>
        )}
      {interior && g.scene === "boathouse" && g.near === "race" && (
        <Suspense fallback={null}>
          <BoathouseRaceSelect />
        </Suspense>
      )}
      {hub && (
        <nav className="world-toolbar" aria-label="World tools">
          {[
            ["travel", "Travel", () => useGame.setState({ panel: "travel" })],
            ["home", "Places", () => useGame.setState({ panel: "places" })],
            ["avatar", "You", () => useGame.setState({ panel: "avatar" })],
            ["memories", "Josh", () => useGame.setState({ panel: "memories" })],
            [
              "settings",
              "Settings",
              () => useGame.setState({ panel: "settings" }),
            ],
          ].map(([icon, label, action]) => (
            <button
              key={String(label)}
              data-cue="none"
              className={
                g.panel === icon || (icon === "home" && g.panel === "places")
                  ? "active"
                  : ""
              }
              onClick={action as () => void}
            >
              <Icon name={String(icon)} size={21} />
              <span>{String(label)}</span>
            </button>
          ))}
          <a href="/work">
            <Icon name="back" size={20} />
            <span>Portfolio</span>
          </a>
        </nav>
      )}
      <div className="game-footer">
        <SaveIndicator />
        <button onClick={() => useGame.setState({ panel: "help" })}>
          <Icon name="help" size={15} />
          <span className="keyboard-hint">
            {game ? "Controls" : `${walkArrows ? "Arrows" : "WASD"} / ${glyph("interact", walkArrows)}`}
          </span>
          <span className="touch-hint">Controls</span>
        </button>
      </div>
      <ToastStack />
      <PassportPanel />
      <Presence show={listenOpen}>
        <Modal title="Listen" close={closeListen} className="listen-modal">
          <ListenTabs onClose={closeListen} />
        </Modal>
      </Presence>
      <Presence show={g.panel === "avatar"}>
        <Modal eyebrow="" title="Your character" close={closePanel}>
          <div className="color-swatches">
            {[
              "#6f8670",
              "#b6745b",
              "#698e9a",
              "#c7a45f",
              "#8b7a99",
              "#414b53",
            ].map((c) => (
              <button
                key={c}
                style={{ background: c }}
                aria-label={`Wear ${c}`}
                aria-pressed={g.save.color === c}
                onClick={() => g.customize(c, g.save.hat)}
              >
                {g.save.color === c && <Icon name="check" />}
              </button>
            ))}
          </div>
          <button
            className="setting-row"
            onClick={() => g.customize(g.save.color, !g.save.hat)}
          >
            <span>Cap</span>
            <b>{g.save.hat ? "On" : "Off"}</b>
          </button>
          <button className="primary-button" onClick={closePanel}>
            Done
          </button>
        </Modal>
      </Presence>
      <Presence show={g.panel === "memories" || g.panel === "profile"}>
        <Modal eyebrow="" title="Joshua Koo" close={closePanel}>
          <JoshLinks />
        </Modal>
      </Presence>
      <Presence show={g.panel === "welcome"}>
        <Modal title="Welcome to Joshua’s world" close={closePanel} className="welcome-modal">
          <WelcomeCard
            close={closePanel}
            showAround={() => useGame.setState({ panel: "places" })}
          />
        </Modal>
      </Presence>
      <Presence show={g.panel === "settings"}>
        <Modal eyebrow="" title="Settings" close={closePanel}>
          <button
            className="setting-row"
            onClick={() => {
              closePanel();
              openPassport();
            }}
          >
            <span>Passport: stamps, medals, Daily Three</span>
            <kbd>P</kbd>
          </button>
          <button
            className="setting-row"
            onClick={() => useGame.setState({ panel: "welcome" })}
          >
            <span>Welcome tour</span>
            <Icon name="arrow" size={17} />
          </button>
          <SoundSettings />
          <Suspense fallback={null}>
            <LookSettings />
          </Suspense>
          <QualitySetting />
          <p className="local-note">
            Saved in this browser only. Back up your save to keep a copy.
          </p>
          <button
            className="setting-row"
            onClick={() => {
              const data = new Blob([JSON.stringify(g.save, null, 2)], {
                  type: "application/json",
                }),
                url = URL.createObjectURL(data),
                a = document.createElement("a");
              a.href = url;
              a.download = "joshua-exe-save.json";
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            <span>Back up your local save</span>
            <span>↓</span>
          </button>
          <a className="setting-row" href="/">
            Replay the portfolio intro <span>↗</span>
          </a>
        </Modal>
      </Presence>
      <Presence show={g.panel === "help"}>
        <Modal eyebrow="" title="Controls" close={closePanel}>
          <div className="help-grid">
            <b>Walk</b>
            <p>
              <span className="keyboard-hint">
                <span className="keycaps">
                  <kbd>W</kbd>
                  <kbd>A</kbd>
                  <kbd>S</kbd>
                  <kbd>D</kbd>
                </span>{" "}
                or arrows, or click the ground. Hold <kbd>Shift</kbd> to
                sprint.
              </span>
              <span className="touch-hint">
                Drag the round stick or tap the ground.
              </span>{" "}
              Choose a building label to walk there.
            </p>
            <b className="keyboard-hint">Hands</b>
            <p className="keyboard-hint">
              Left hand walks, right hand acts: <KeyHint action="interact" /> use or
              talk, <KeyHint action="drop" /> drop, <kbd>J</kbd> / <kbd>L</kbd> turn
              (and pick left / right in games). <kbd>E</kbd> and <kbd>Q</kbd> still
              work. Keys go by letter, not position.
            </p>
            <b className="keyboard-hint">Two players</b>
            <p className="keyboard-hint">
              Badminton, Blacktop and Banner Rush have <i>2 players · same keyboard</i>. Player 1
              uses the left half: <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>, <kbd>Space</kbd>,
              left <kbd>Shift</kbd>, <kbd>Q</kbd>/<kbd>E</kbd>, <kbd>1</kbd>–<kbd>4</kbd>. Player 2 the
              right half: arrows, <kbd>Enter</kbd>, right <kbd>Shift</kbd>, <kbd>J</kbd>/<kbd>L</kbd>,{" "}
              <kbd>U</kbd> <kbd>I</kbd> <kbd>O</kbd> <kbd>P</kbd>. Some laptop keyboards drop a key
              when several are held: the setup card lights each key, and F (for Space) and K (for
              Enter) are spares.
            </p>
            <b>Look</b>
            <p>
              Drag to look. In the village view, drag the world to turn it
              <span className="keyboard-hint">
                {" "}
                or hold <kbd>J</kbd> / <kbd>L</kbd>
              </span>
              . In the walk view the camera follows behind you; two fingers on
              a trackpad or a drag look around, pinch or the wheel zooms (on a
              phone, drag the scene and walk with the stick)<span className="keyboard-hint">, or hold <kbd>J</kbd> / <kbd>L</kbd></span>;
              W walks where you look. Settings › Walk view changes how the
              mouse looks. Scroll or pinch to zoom.
              <span className="keyboard-hint">
                {" "}
                <kbd>V</kbd> switches to the walk view.
              </span>
            </p>
            <b>Doors</b>
            <p>
              Walk up to a door and{" "}
              <span className="keyboard-hint">
                press <KeyHint action="interact" /> or{" "}
              </span>
              tap Enter. To leave, use Exit: you walk to the door and step
              outside. Or walk back onto the door mat and{" "}
              <span className="keyboard-hint">
                press <KeyHint action="interact" /> or{" "}
              </span>
              tap Exit.
            </p>
            <b>Menus</b>
            <p>
              <span className="keyboard-hint">
                <kbd>Esc</kbd> closes a panel or pauses.{" "}
              </span>
              The bar at the bottom holds travel, places and settings.
            </p>
            <b>Row</b>
            <p>
              <span className="keyboard-hint">
                <span className="nowrap">
                  <kbd>A</kbd>/<kbd>D</kbd> steer,
                </span>{" "}
                <kbd>Space</kbd> burst, hold <kbd>S</kbd> to hold water.{" "}
              </span>
              <span className="touch-hint">
                Hold arrows to steer and Burst to sprint. Tap a pace or
                Catch.{" "}
              </span>
              Catch in the green for a boost. Sprinting drains energy.
            </p>
            <b>Shoot</b>
            <p>
              <span className="keyboard-hint">
                <kbd>W</kbd>
                <kbd>A</kbd>
                <kbd>S</kbd>
                <kbd>D</kbd> move, hold <kbd>Space</kbd> to charge.{" "}
              </span>
              <span className="touch-hint">
                Drag the stick. Hold Shoot; slide to aim.{" "}
              </span>
              Release in the gold. Chase rebounds or wait for a new ball.
            </p>
            <b>Explore</b>
            <p>
              Wander the worlds, try the games and find what is tucked away.
              Progress is saved in this browser.
            </p>
          </div>
        </Modal>
      </Presence>
      <Presence show={g.panel === "travel"}>
        <Modal title="Travel" close={closePanel}>
          <TravelMap
            world={g.world}
            onChoose={(destination) => {
              keys.clear();
              touch.x = touch.z = 0;
              runtime.path = [];
              runtime.target = null;
              useGame.setState({ panel: "none", travelRequest: destination });
            }}
          />
        </Modal>
      </Presence>
      <Presence show={g.panel === "places"}>
        <Modal title="Places" close={closePanel}>
          <nav className="places-list" aria-label="Walk to a place">
            {destinationsInWorld(g.world).map((door) => (
              <button
                key={door.id}
                onClick={() => {
                  closePanel();
                  if (g.scene !== "hub") g.go("hub");
                  walkTo(door.x, door.z);
                }}
              >
                <span>{door.name}</span>
                <Icon name="arrow" size={18} />
              </button>
            ))}
          </nav>
        </Modal>
      </Presence>
      <Presence show={g.panel === "desk"}>
        <Modal title="Desk" close={closePanel}>
          <div className="study-links">
            {DESK_LINKS.map(([label, href]) => {
              const external = href.startsWith("https:");
              return (
                <a
                  key={href}
                  href={href}
                  target={external ? "_blank" : undefined}
                  rel={external ? "noopener" : undefined}
                >
                  {label} <span>↗</span>
                </a>
              );
            })}
          </div>
        </Modal>
      </Presence>
      <Presence show={g.panel === "history" && !!reading}>
        {reading && (
          <Suspense fallback={null}>
            <LandmarkCard id={reading} Modal={Modal} close={closePanel} />
          </Suspense>
        )}
      </Presence>
      <Presence show={g.paused}>
        <Modal
          eyebrow=""
          title="Paused"
          close={() => useGame.setState({ paused: false })}
        >
          <button
            className="primary-button"
            onClick={() => useGame.setState({ paused: false })}
          >
            Keep playing <Icon name="arrow" size={17} />
          </button>
          {gameMode && (
            <button
              className="quiet-button"
              onClick={() => {
                window.dispatchEvent(new Event("interior-game-close"));
                endGameMode();
                useGame.setState({ paused: false });
              }}
            >
              Leave game
            </button>
          )}
          {!hub && (
            <button className="quiet-button" onClick={() => g.go("hub")}>
              Return to village
            </button>
          )}
          <a className="quiet-button" href="/">
            Back to portfolio
          </a>
        </Modal>
      </Presence>
      <Presence show={!!g.result}>
        <Modal
          title={g.result?.title ?? ""}
          close={() => g.go(g.scene === "rowing" ? "boathouse" : "hub")}
        >
          <ResultCard
            {...resultScore(g.result)}
            detail={g.result?.detail}
            onReplay={() => {
              runtime.aim = 0;
              runtime.raceCadence = 30;
              g.go(g.scene as Scene);
            }}
            onBack={() => g.go(g.scene === "rowing" ? "boathouse" : "hub")}
            backLabel={
              g.scene === "rowing"
                ? "Back to the boathouse"
                : g.scene === "golf"
                  ? "Back to the island"
                  : "Back to the village"
            }
          />
        </Modal>
      </Presence>
    </div>
  );
}
