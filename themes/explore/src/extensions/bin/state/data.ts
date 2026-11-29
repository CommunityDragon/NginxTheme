// The parsed .bin.json: its objects, named ones before hashed ones, and their grouping by type.
export type BinObject = { [k: string]: unknown; __type?: string };
export type BinData = Record<string, unknown>;
/** an object and its key (a path, or a hash in braces) */
export type Entry = [string, BinObject];

export interface BinFile {
  /** every object, sorted */
  all: Entry[];
  byKey: Map<string, BinObject>;
  /** type -> the keys of its objects */
  types: Map<string, string[]>;
  /** how many files this one links to */
  linked: number;
}

export const isHash = (s: string) => /^\{[0-9a-f]{8}\}$/.test(s);
export const short = (k: string) => (isHash(k) ? k : k.split("/").pop() || k);
export const isAsset = (v: unknown): v is string =>
  typeof v === "string" && /^assets\/.+\.(dds|tex|png)$/i.test(v);

export function readFile(data: BinData): BinFile {
  const all = Object.entries(data)
    .filter(([k, v]) => k !== "__linked" && v && typeof v === "object")
    .sort(([a], [b]) => +isHash(a) - +isHash(b) || (a < b ? -1 : a > b ? 1 : 0)) as Entry[];
  const types = new Map<string, string[]>();
  for (const [k, o] of all) {
    const ty = String(o.__type ?? "");
    const g = types.get(ty);
    g ? g.push(k) : types.set(ty, [k]);
  }
  const linked = Array.isArray(data.__linked) ? data.__linked.length : 0;
  return { all, byKey: new Map(all), types, linked };
}

/** the first eight asset paths an object refers to, at any depth */
export function assetsOf(object: BinObject) {
  const as = new Set<string>();
  const walk = (v: unknown) => {
    if (as.size >= 8) return;
    if (isAsset(v)) as.add(v);
    else if (v && typeof v === "object") for (const x of Object.values(v)) walk(x);
  };
  walk(object);
  return as;
}
