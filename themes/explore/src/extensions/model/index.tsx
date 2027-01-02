// The model viewer (?view=model on a character's folder, see state/address.ts): a League character in
// 3D with its animations, effects, skins and parts, and a .glb of it. The visitor's browser does all of it.
//   lib/character   reads the game's mesh, skeleton and animation files, shared with the map viewer
//   lib/viewer      the camera, the drawing and the player, shared with the other 3D view (?view=models)
//   state/model     fetches all that for one skin; state/glb and save write it
//   state/effects   plays the game's effects on it: the orb in a hand, a spell, a hit
//   state/viewer    ties them together for the components
import { definePage } from "../../api";
import { ModelView } from "./components/ModelView";
import type manifest from "./manifest";
import { createViewer } from "./state/viewer";
import "../../styles/game-views.css";
import "../../styles/model-views.css";
import "./model.css";

export const page = definePage<typeof manifest>((ext) => {
  const viewer = createViewer(ext);
  ext.page.render("view", <ModelView t={ext.t} viewer={viewer} files={ext.route.folder} />);
});
