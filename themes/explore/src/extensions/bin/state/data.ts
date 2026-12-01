// The parsed .bin.json: its objects, named ones before hashed ones, and their grouping by type.

/** one object of the .bin: its fields, and the class it was read as */
export type BinObject = { [key: string]: unknown; __type?: string };
/** the .bin.json as fetched: object key -> object, and "__linked" (the files it links to) */
export type BinData = Record<string, unknown>;
/** an object and its key (a path, or a hash in braces) */
export type Entry = [string, BinObject];

/** the parsed file */
export interface BinFile {
  /** every object, sorted */
  all: Entry[];
  /** key -> object */
  byKey: Map<string, BinObject>;
  /** type -> the keys of its objects */
  types: Map<string, string[]>;
  /** how many files this one links to */
  linked: number;
}

/** the key is an unresolved hash ("{0a1b2c3d}") rather than a path */
export const isHash = (key: string) => /^\{[0-9a-f]{8}\}$/.test(key);
/** a path's last part, or the hash */
export const shortName = (key: string) => (isHash(key) ? key : key.split("/").pop() || key);

/** the value is a path to a picture under assets/ */
export const isAsset = (value: unknown): value is string =>
  typeof value === "string" && /^assets\/.+\.(dds|tex|png)$/i.test(value);

/** sorts the objects (named first, then by key) and groups their keys by type */
export function readFile(data: BinData): BinFile {
  const all = Object.entries(data)
    .filter(([key, value]) => key !== "__linked" && value && typeof value === "object")
    .sort(([a], [b]) => +isHash(a) - +isHash(b) || compareKeys(a, b)) as Entry[];
  const types = new Map<string, string[]>();
  for (const [key, object] of all) {
    const type = String(object.__type ?? "");
    const keys = types.get(type);
    if (keys) {
      keys.push(key);
    } else {
      types.set(type, [key]);
    }
  }
  const linked = Array.isArray(data.__linked) ? data.__linked.length : 0;
  return { all, byKey: new Map(all), types, linked };
}

/** keys compared code unit by code unit */
function compareKeys(left: string, right: string) {
  if (left < right) {
    return -1;
  }
  if (left > right) {
    return 1;
  }
  return 0;
}

/** how many of an object's asset paths assetsOf lists */
const ASSETS_LISTED = 8;

/** the first eight asset paths an object refers to, at any depth */
export function assetsOf(object: BinObject) {
  const assets = new Set<string>();
  const walk = (value: unknown) => {
    if (assets.size >= ASSETS_LISTED) {
      return;
    }
    if (isAsset(value)) {
      assets.add(value);
    } else if (value && typeof value === "object") {
      for (const child of Object.values(value)) {
        walk(child);
      }
    }
  };
  walk(object);
  return assets;
}
