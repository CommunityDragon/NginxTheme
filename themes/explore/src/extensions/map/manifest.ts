// The map viewer's manifest: its view, and the buttons to it for .mapgeo files and for the folders of maps.
// VALORANT's maps and 2XKO's stages are .glb files in the folder of the models (cdragon/models/), whose own
// view (extensions/models) has a button for every .glb and sends the visitor on to this one for a map.
import type { Manifest } from "../../api";

/** how high a map is in the details panel */
const PREVIEW = 240;

/** #/map/map11, and #/map/ascent in VALORANT; the details panel offers it for the files of League's maps */
export default {
  name: "3D maps",
  description:
    "Shows Summoner's Rift, the TFT arenas, every other League map, VALORANT's maps and 2XKO's stages in 3D.",
  page: true,
  contributes: {
    routes: [
      {
        path: "map",
        games: ["lol"],
        first: "map11",
        folder: "game/data/maps/mapgeometry/{thing}/",
        match: "^game/data/maps/mapgeometry/(?:([^/]+)/)?",
        hash: ["map", "layer", "pit", "figures", "effects", "places", "at", "mark"],
      },
      { path: "map", games: ["val", "2xko"], thing: "map", hash: ["at", "eyes"] },
    ],
    places: { view: true, preview: true },
    library: [
      {
        match: "^lol/(?:latest|pbe)/$",
        group: "watch",
        order: 20,
        links: [{ label: "library.maps", href: "#/map" }],
      },
      {
        match: "^val/latest/$",
        group: "watch",
        order: 20,
        links: [{ label: "library.maps", href: "#/map" }],
      },
      {
        match: "^2xko/latest/$",
        group: "watch",
        order: 20,
        links: [{ label: "library.stages", href: "#/map" }],
      },
    ],
    fileActions: [
      {
        match: "\\.mapgeo$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "#/map?file={name}",
        folder: true,
        preview: PREVIEW,
      },
    ],
    folderActions: [
      {
        match: "^lol/(?:latest|pbe)/game/data/maps/mapgeometry/$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "#/map",
      },
      {
        match: "^lol/(?:latest|pbe)/game/data/maps/mapgeometry/([^/]+)/",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "#/map/{1}",
        preview: PREVIEW,
      },
      {
        match: "^val/[^/]+/cdragon/models/$",
        label: "tools.map_val",
        en: "VALORANT 3D maps",
        icon: "map",
        href: "#/map",
      },
      {
        match: "^2xko/[^/]+/cdragon/models/$",
        label: "tools.map_2xko",
        en: "2XKO 3D stages",
        icon: "map",
        href: "#/map",
      },
    ],
  },
} satisfies Manifest;
