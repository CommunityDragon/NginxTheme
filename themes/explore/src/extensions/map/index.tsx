// The map viewer (?view=map on a folder of maps, see state/address.ts): Summoner's Rift, the Howling
// Abyss, the arenas of TFT and every other map of a patch in 3D. The visitor's browser does all of it.
//   state/mapgeo      reads the shape of a map
//   state/materials   reads which picture its meshes wear, and how
//   state/layers      says what shows: a map's file holds each dragon's version of it
//   state/arena       finds the versions of a TFT arena: at the start, and levelled up (state/board
//                     tells whether one is whole)
//   state/files       fetches all that for one map, state/ground where the game is played on it
//   state/pictures    fetches the pictures its meshes wear
//   state/placements  finds who stands on it, state/figures fetches them: turrets, monsters, animals
//   state/effects     plays its fires, waterfalls and lights, which state/placed-effects finds
//   state/renderer    draws it (WebGL 2), with the figures in state/crowd; state/flight is the camera over
//                     it, state/sight says what that sees, state/clock when the next picture is due
//   state/glb         writes what shows as a .glb, state/save fetches what goes into it
//   state/names       the maps of the patch and what they are called
//   state/viewer      ties them together for the components
import { defineExtension } from "../../api";
import { MapView } from "./components/MapView";
import type manifest from "./manifest";
import { createMapViewer } from "./state/viewer";
import "../../styles/game-views.css";
import "../../styles/toggle-switch.css";
import "./map.css";

export default defineExtension<typeof manifest>((ext) => {
  const viewer = createMapViewer(ext);
  ext.page.render("view.root", <MapView t={ext.t} viewer={viewer} files={ext.CD.pathname} />, {
    class: "view-root--map",
  });
});
