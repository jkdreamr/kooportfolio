import { useLayoutEffect, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { runtime, useGame } from "../core/store";
import { useGameMode } from "../core/gameMode";
import type { WorldId } from "../core/worlds";
import { landmarkCardAt, type LandmarkCard } from "../core/landmarkHistory";
import { useLandmarkReading } from "../core/landmarkReading";
import { cue } from "../core/audio/cues";
import { is } from "../core/keymap";
import { KeyHint } from "../ui/KeyHint";

function free(world: WorldId) {
  const g = useGame.getState();
  return (
    g.world === world &&
    g.scene === "hub" &&
    !g.paused &&
    !g.traveling &&
    !g.overlayLocked &&
    g.panel === "none" &&
    !useGameMode.getState().active
  );
}

export function openLandmarkCard(card: LandmarkCard) {
  useLandmarkReading.setState({ id: card.id });
  useGame.setState({ panel: "history" });
  cue("rustle");
}

/**
 * Walk up to a monument and a "Read" prompt appears beside it; E or a tap
 * opens its history card. Doors, villagers and other prompts keep E when
 * they have it (`near` is set). Polled a few times a second, no per-frame
 * allocation.
 */
export function LandmarkHistory({ world }: { world: WorldId }) {
  const [card, setCard] = useState<LandmarkCard | null>(null);
  const timer = useRef(0);
  useFrame((_, delta) => {
    timer.current += delta;
    if (timer.current < 0.15) return;
    timer.current = 0;
    const next =
      free(world) && !useGame.getState().near
        ? (landmarkCardAt(world, runtime.x, runtime.z) ?? null)
        : null;
    setCard((old) => (old === next ? old : next));
  });
  // A layout effect registers before the passive-effect key handlers of the
  // side activities, so reading wins E at a monument.
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        !is("interact", e.key) ||
        e.repeat ||
        e.isComposing ||
        (e.target instanceof HTMLElement &&
          (e.target.matches("input,textarea,select") ||
            e.target.isContentEditable)) ||
        !free(world) ||
        useGame.getState().near
      )
        return;
      const here = landmarkCardAt(world, runtime.x, runtime.z);
      if (!here) return;
      openLandmarkCard(here);
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [world]);
  if (!card) return null;
  return (
    <Html
      position={[card.p[0], 2.2, card.p[1]]}
      center
      zIndexRange={[19, 0]}
    >
      <button
        type="button"
        className="side-quest-action"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={() => openLandmarkCard(card)}
        aria-label={`Read about ${card.name}`}
      >
        Read · {card.name}
        <KeyHint action="interact" />
      </button>
    </Html>
  );
}
