import { useEffect, useMemo } from "react";
import { Box } from "../world/Models";
import { cognitionTexture } from "../world/cognitionLogo";

type MarkProps = {
  p: [number, number, number];
  size: [number, number];
};

function CognitionMark({
  p,
  size: [width, height],
  variant,
}: MarkProps & { variant: "wordmark" | "badge" | "screen" }) {
  const texture = useMemo(() => {
    const px = 1024;
    const pxHeight = Math.round((px * height) / width);
    return variant === "screen"
      ? cognitionTexture("devin", px, pxHeight, "#101b24", "#f2f2f2", 0.34)
      : cognitionTexture(
          variant === "wordmark" ? "wordmark" : "mark",
          px,
          pxHeight,
          "#263747",
          "#ffffff",
          variant === "wordmark" ? 0.6 : 0.62,
        );
  }, [width, height, variant]);
  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <mesh position={p}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

export function CognitionPlaque({
  p,
  size: [width, height],
  depth = 0.14,
}: MarkProps & { depth?: number }) {
  const rim = Math.min(0.12, height * 0.11);
  return (
    <group position={p}>
      <Box s={[width + rim, height + rim, depth]} c="#687888" />
      <CognitionMark
        p={[0, 0, depth / 2 + 0.006]}
        size={[width, height]}
        variant="wordmark"
      />
    </group>
  );
}

export function CognitionDeskBadge({ p, size: [width, height] }: MarkProps) {
  return (
    <group position={p}>
      <Box
        p={[0, 0.04, -0.04]}
        s={[width, 0.08, 0.15]}
        c="#394c5b"
      />
      <group position={[0, height * 0.47, 0]} rotation={[-0.42, 0, 0]}>
        <Box s={[width + 0.035, height + 0.035, 0.045]} c="#687888" />
        <CognitionMark p={[0, 0, 0.028]} size={[width, height]} variant="badge" />
      </group>
    </group>
  );
}

export function CognitionScreen(props: MarkProps) {
  return <CognitionMark {...props} variant="screen" />;
}
