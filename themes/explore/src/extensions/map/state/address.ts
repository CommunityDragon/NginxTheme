// What the page's address says to show: ?file= is a map of the folder, and the hash what the visitor
// picked since, kept up to date so the address can be shared: another map, its version, and where the
// camera is: #map=map22/base_dragon_fire&layer=4&at=7410,7440,9000,0,56
import type { Stand } from "./flight.ts";
import type { Layers } from "./layers.ts";

/** the folder all maps are in, under the patch */
export const MAPS_FOLDER = "game/data/maps/mapgeometry/";

/** what the visitor picked, undefined where they have not */
export interface Picks {
  /** the map's folder and file, without its ending: "map11/base_srx" */
  map?: string;
  layers: Partial<Layers>;
  stand?: Stand;
  /** without what stands on the map */
  isBare?: boolean;
  /** without the effects that play on it */
  isPlain?: boolean;
}

/** the map of each folder the game is mostly played on: a page opens with it when its address names none */
export const FIRST_MAPS: Record<string, string> = {
  map11: "map11/base_srx",
  map12: "map12/base",
  map22: "map22/base",
  map30: "map30/arenaa",
  map453: "map453/jade_container",
};

const FIRST = FIRST_MAPS.map11;

const DEGREES = 180 / Math.PI;

/** `prefix` is the page's folder inside the patch */
export function mapOf(prefix: string, search: string) {
  const folder = prefix.startsWith(MAPS_FOLDER)
    ? prefix.slice(MAPS_FOLDER.length).replace(/\/$/, "")
    : "";
  const file = new URLSearchParams(search).get("file") ?? "";
  return folder && /^[\w-]+\.mapgeo$/i.test(file)
    ? `${folder}/${file.slice(0, -".mapgeo".length)}`.toLowerCase()
    : (FIRST_MAPS[folder] ?? FIRST);
}

export function readPicks(hash: string): Picks {
  const values = new URLSearchParams(hash.replace(/^#/, ""));
  const map = values.get("map") ?? "";
  const number = (name: string) => {
    const value = Number(values.get(name) ?? Number.NaN);
    return Number.isInteger(value) ? value : undefined;
  };
  return {
    map: /^\w+\/[\w-]+$/.test(map) ? map : undefined,
    layers: { layer: number("layer"), pit: number("pit") },
    stand: readStand(values.get("at") ?? ""),
    isBare: values.get("figures") === "0",
    isPlain: values.get("effects") === "0",
  };
}

/** the camera in the game's own numbers: x and z on the ground, how far away, turned and tilted in
 *  degrees. The viewer's x goes the other way */
function readStand(text: string): Stand | undefined {
  const numbers = text.split(",").map(Number);
  if (numbers.length !== 5 || !numbers.every(Number.isFinite)) {
    return undefined;
  }
  const [x, z, distance, turn, tilt] = numbers;
  return { x: -x, z, distance, turn: Math.PI + turn / DEGREES, tilt: tilt / DEGREES };
}

const standText = ({ x, z, distance, turn, tilt }: Stand) => {
  const degrees = Math.round((turn - Math.PI) * DEGREES) % 360;
  return [-x, z, distance, degrees, tilt * DEGREES].map((value) => Math.round(value)).join(",");
};

/** the hash for the picks, "" for none */
export function picksHash({ map, layers, stand, isBare, isPlain }: Picks) {
  const parts = [
    map && `map=${map}`,
    layers.layer && `layer=${layers.layer}`,
    layers.pit && `pit=${layers.pit}`,
    isBare && "figures=0",
    isPlain && "effects=0",
    stand && `at=${standText(stand)}`,
  ].filter(Boolean);
  return parts.length > 0 ? `#${parts.join("&")}` : "";
}
