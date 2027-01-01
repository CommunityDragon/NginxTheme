// The map viewer's manifest: its view, and the buttons to it for .mapgeo files and for the folders of maps.
// VALORANT's maps and 2XKO's stages are .glb files in the folder of the models (cdragon/models/), whose own
// view (extensions/models) has a button for every .glb and sends the visitor on to this one for a map.
import type { Manifest } from "../../api";

/** ?view=map on a folder of maps, or on a version of VALORANT or 2XKO; the details panel offers it for their
 *  files */
export default {
  name: "3D maps",
  description:
    "Shows Summoner's Rift, the TFT arenas, every other League map, VALORANT's maps and 2XKO's stages in 3D.",
  page: true,
  contributes: {
    view: true,
    places: { "view.root": true },
    library: [
      {
        match: "^lol/(?:latest|pbe)/$",
        group: "watch",
        order: 20,
        links: [
          { label: "library.maps", href: "game/data/maps/mapgeometry/map11/?view=map" },
        ],
      },
      {
        match: "^val/latest/$",
        group: "watch",
        order: 20,
        links: [
          { label: "library.maps", href: "?view=map" },
        ],
      },
      {
        match: "^2xko/latest/$",
        group: "watch",
        order: 20,
        links: [
          { label: "library.stages", href: "?view=map" },
        ],
      },
    ],
    fileActions: [
      {
        match: "\\.mapgeo$",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "?view=map&file={name}",
        folder: true,
      },
    ],
    folderActions: [
      {
        match: "^lol/(?:latest|pbe)/game/data/maps/mapgeometry/",
        label: "details.model",
        en: "View in 3D",
        icon: "cube",
        href: "?view=map",
      },
      {
        match: "^val/[^/]+/cdragon/models/$",
        label: "tools.map_val",
        en: "VALORANT 3D maps",
        icon: "map",
        href: "../../?view=map",
      },
      {
        match: "^2xko/[^/]+/cdragon/models/$",
        label: "tools.map_2xko",
        en: "2XKO 3D stages",
        icon: "map",
        href: "../../?view=map",
      },
    ],
  },
} satisfies Manifest;
