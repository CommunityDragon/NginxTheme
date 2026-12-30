// What the page's address says to show: ?file= is a map of the folder, and the hash what the visitor
// picked since, kept up to date so the address can be shared: another map, its version, and where the
// camera is: #map=map22/base_dragon_fire&layer=4&at=7410,7440,9000,0,56
// A link to a position of a match has only its two numbers: #at=9866,4414 looks at it from close by, with a mark over
// it, which stays in the address as mark=9866,4414 when the camera moves.
import { type Stand, standAt } from "./flight.ts";
import type { Layers } from "./layers.ts";

/** the folder all maps are in, under the patch */
export const MAPS_FOLDER = "game/data/maps/mapgeometry/";

/** a place on the ground */
export interface Spot {
  x: number;
  z: number;
}

/** what the visitor picked, undefined where they have not */
export interface Picks {
  /** the map's folder and file, without its ending: "map11/base_srx" */
  map?: string;
  layers: Partial<Layers>;
  stand?: Stand;
  /** the position with a mark over it, in the viewer's space */
  mark?: Spot;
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
  const at = readNumbers(values.get("at"));
  const position = spotOf(at);
  return {
    map: /^\w+\/[\w-]+$/.test(map) ? map : undefined,
    layers: { layer: number("layer"), pit: number("pit") },
    stand: position ? standAt(position) : standOf(at),
    mark: position ?? spotOf(readNumbers(values.get("mark"))),
    isBare: values.get("figures") === "0",
    isPlain: values.get("effects") === "0",
  };
}

/** numbers with commas between them, none when one of them is something else */
function readNumbers(text: string | null) {
  const numbers = (text || "none").split(",").map(Number);
  return numbers.every(Number.isFinite) ? numbers : [];
}

/** the game's x and z. The viewer's x goes the other way */
const spotOf = (numbers: number[]): Spot | undefined =>
  numbers.length === 2 ? { x: -numbers[0], z: numbers[1] } : undefined;

/** the camera in the game's own numbers: x and z on the ground, how far away, turned and tilted in degrees */
function standOf(numbers: number[]): Stand | undefined {
  if (numbers.length !== 5) {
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
export function picksHash({ map, layers, stand, mark, isBare, isPlain }: Picks) {
  const parts = [
    map && `map=${map}`,
    layers.layer && `layer=${layers.layer}`,
    layers.pit && `pit=${layers.pit}`,
    isBare && "figures=0",
    isPlain && "effects=0",
    stand && `at=${standText(stand)}`,
    mark && `mark=${Math.round(-mark.x)},${Math.round(mark.z)}`,
  ].filter(Boolean);
  return parts.length > 0 ? `#${parts.join("&")}` : "";
}
