// A map in a frame on somebody else's page (src/embed): one of League's or TFT's (…/mapgeometry/map11/?view=map&embed=1)
// or one that is a finished file, VALORANT's and 2XKO's (?view=map&map=ascent&embed=1).
import type { OpenEmbed } from "../../lib/embed-view";
import { WITH_WORLDS } from "./state/world/with-worlds";
import "./map.css";
import "./worlds.css";

export const open: OpenEmbed = async (host) => {
  // who looks at one kind of map does not need the code for the other
  const { openAlone } = WITH_WORLDS.test(host.route.patch)
    ? await import("./components/WorldAlone")
    : await import("./components/MapAlone");
  return openAlone(host);
};
