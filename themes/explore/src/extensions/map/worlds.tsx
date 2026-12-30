// The maps of VALORANT and the stages of 2XKO (?view=map&map=ascent, see state/world/address.ts): finished .glb
// files that one flies over, or walks through at the height of a player's eyes.
//   state/world/maps      the maps of the version, with their names and pictures
//   state/world/games     what differs from game to game, each with a file of its own
//   state/world/reader    has a file read by a worker (src/workers/world), which packs it for the card
//   state/world/renderer  draws it, and choice picks what of it: what is in sight and large enough
//   state/world/overview  the camera that shows the whole map: League's flight, or the model viewer's
//   state/world/walk      walking: keys, mouse and fingers; floors is what one stands on, landing where one
//                         comes down, callouts where the ground is at one, glide the way between the cameras
//   state/world/labels    the names of the places on the picture
//   state/world/viewer    ties them together for the components
import type { PageExt } from "../../api";
import { WorldView } from "./components/WorldView";
import { worldGameOf } from "./state/world/games";
import { createWorldViewer } from "./state/world/viewer";
import "./worlds.css";

export function showWorlds(ext: PageExt) {
  const viewer = createWorldViewer(ext, worldGameOf(ext.route.patch));
  ext.page.render("view.root", <WorldView t={ext.t} viewer={viewer} />, {
    class: "view-root--map",
  });
}
