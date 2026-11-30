import { WorldSceneryParts } from "./WorldSceneryParts";
import { HomeCommunity } from "./CommunityScenery";
import { Suspense, lazy } from "react";
// Its own chunk (engine budget): the beds' solids stay in core/world.
const HomeGardens = lazy(() => import("./HomeGardens").then((m) => ({ default: m.HomeGardens })));
import { HomeWindowLighting } from "./HomeBuildingArt";
import { HOME_PATH_FOOTPRINTS, HOME_PATH_PARTS } from "./env/homePaths";

export { HOME_PATH_FOOTPRINTS };

/** Home yard dressing only: no duplicate rooms, ground, travel or telescope. */
export function HomeWorldEnvironment() {
  return (
    <group name="home-environment">
      <HomeWindowLighting />
      <Suspense fallback={null}>
        <HomeGardens />
      </Suspense>
      <WorldSceneryParts parts={HOME_PATH_PARTS} />
      <HomeCommunity />
    </group>
  );
}
