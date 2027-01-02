// The map viewer (?view=map on a folder of maps, see state/address.ts): Summoner's Rift, the Howling
// Abyss, the arenas of TFT and every other map of a patch in 3D. The visitor's browser does all of it.
//   state/mapgeo      reads the shape of a map
//   state/materials   reads which picture its meshes wear, and how
//   state/layers      says what shows: a map's file holds each dragon's version of it
//   state/arena       finds the versions of a TFT arena: at the start, and levelled up (state/board
//                     tells whether one is whole)
//   state/files       fetches all that for one map, state/ground where the game is played on it
//   state/pictures    fetches the pictures its meshes wear
//   state/placements  finds who stands on it, state/figures fetches them: turrets, monsters, animals. On a
//                     weak machine state/stills does, one at a time (workers/things does the work)
//   state/effects     plays its fires, waterfalls and lights, which state/placed-effects finds
//   state/tiled       draws it from its tiles (lib/tiles). For a map without any, state/whole does from the
//                     game's files (state/renderer)
//   state/extras      draws the figures (state/crowd) and the effects, within what the machine allows
//   state/flight      the camera over it; state/clock says when the next picture is due
//   state/places      the towers, camps and starts one can fly to, state/pin the mark over one, and
//                     state/world/labels their names over the map
//   state/glb         writes what shows as a .glb, state/save fetches what goes into it
//   state/names       the maps of the patch and what they are called
//   state/viewer      ties them together for the components
//
// VALORANT's maps and 2XKO's stages (?view=map on a version of theirs) are finished .glb files, which one can
// also walk through: worlds.tsx shows them, with the same frame, camera and clock, and state/world for the rest.
import { effect, signal } from "@preact/signals";
import { definePage, definePreview } from "../../api";
import { MapPreview } from "./components/MapPreview";
import { MapView } from "./components/MapView";
import type manifest from "./manifest";
import { createMapViewer } from "./state/viewer";
import { WITH_WORLDS } from "./state/world/with-worlds";
import "../../styles/game-views.css";
import "../../styles/model-views.css";
import "../../styles/tearsheet.css";
import "../../styles/toggle-switch.css";
import "./map.css";

export const page = definePage<typeof manifest>(async (ext) => {
  if (WITH_WORLDS.test(ext.route.patch)) {
    const { showWorlds } = await import("./worlds");
    showWorlds(ext);
    return;
  }
  const viewer = createMapViewer(ext);
  ext.page.render("view", <MapView t={ext.t} viewer={viewer} files={ext.route.folder} />);
});

export const preview = definePreview<typeof manifest>(async (ext, { address, isSeen, leave }) => {
  const { open } = await import("./embed");
  const stage = { address, isClear: false, isAlone: true, isSmall: true };
  const view = await open({ ...ext, stage, leaveFor: leave });
  /** another file was chosen; its map waits until somebody sees it */
  const isOther = signal(false);
  if (!ext.signal.aborted) {
    ext.page.render("preview", <MapPreview t={ext.t} view={view} isSeen={isSeen} />);
  }

  const stops = [
    effect(() => {
      if (isSeen.value && isOther.value) {
        isOther.value = false;
        queueMicrotask(view.follow);
      }
    }),
    effect(() => {
      const { kind, canRetry } = view.status.value;
      if (kind === "noWebgl" || (kind === "trouble" && !canRetry)) {
        queueMicrotask(leave);
      }
    }),
  ];
  ext.signal.addEventListener("abort", () => stops.map((stop) => stop()));
  return () => {
    isOther.value = true;
  };
});
