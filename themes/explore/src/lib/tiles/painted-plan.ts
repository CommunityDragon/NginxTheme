// Sorts what is drawn of a painted map (protocol.ts) into lists as in plan.ts, one for each way of drawing with the same
// pictures. What only lies over the rest, like decals and glows, is drawn mesh by mesh, the farthest first, and
// neighbours that are drawn alike are one call.
import type { Listed } from "./choice.ts";
import { copyCorners } from "./plan.ts";
import { LOOKS, plainPicture, RUN_NUMBERS, type Tree, UNLIT, Wear } from "./protocol.ts";
import type { Kept, Shelf } from "./shelf.ts";

const CLEAR = LOOKS.indexOf("clear");

/** The bits of how something is drawn. The first ones choose the shader: whether it has holes or is see-through,
 *  takes the colours of the ground, has an overlay, light of its own, or no picture at all */
export const Style = {
  cut: 1,
  clear: 2,
  onGround: 4,
  overlaid: 8,
  lit: 16,
  bare: 32,
  endsAcross: 64,
  endsDown: 128,
  twoSided: 256,
  adds: 512,
  darkens: 1024,
  decal: 2048,
} as const;

/** those that need a shader of their own */
export const SHADER_BITS = Style.endsAcross - 1;
/** what lies over the map: it hides nothing, so it matters what is drawn before it */
const LAID = Style.adds | Style.darkens | Style.decal;

/** the bits in which a picture says how it is worn, and what they are here */
const WORN: [number, number][] = [
  [Wear.endsAcross, Style.endsAcross],
  [Wear.endsDown, Style.endsDown],
  [Wear.twoSided, Style.twoSided],
  [Wear.onGround, Style.onGround],
];

/** these matter only where one sees through */
const WORN_CLEAR: [number, number][] = [
  [Wear.adds, Style.adds],
  [Wear.darkens, Style.darkens],
  [Wear.decal, Style.decal],
];

/** an overlay of this changes nothing */
const NEUTRAL = 0.5;
/** the numbers of the textures in the key of a list have so many bits */
const TEXTURE_BITS = 8;

/** triangles that are drawn in one call */
export interface DrawList {
  style: number;
  /** the texture with their picture, and the one with their light */
  texture: number;
  light: number;
  /** the first of their corners, and how many there are */
  start: number;
  count: number;
}

/** a run that lies over the map */
interface Sheet {
  kept: Kept;
  run: number;
  mesh: number;
  /** metres from the eye */
  away: number;
}

export type PaintedPlan = ReturnType<typeof createPaintedPlan>;

/** room for so many triangles from a shelf */
export function createPaintedPlan(shelf: Shelf, triangles: number, tree: Tree) {
  const indices = new Uint32Array(triangles * 3);
  const styles = stylesOf(tree);
  const centres = tree.painted?.centres ?? new Float32Array(0);
  const lists = new Map<number, DrawList>();
  /** what one does not see through, what has soft edges, the decals, and what else lies over the map */
  let solid: DrawList[] = [];
  let soft: DrawList[] = [];
  let decals: DrawList[] = [];
  let sheets: DrawList[] = [];
  let textures = new Uint8Array(0);
  let total = 0;

  /** what is drawn alike has the same number */
  function keyOf({ runs, coat }: Kept, run: number) {
    const picture = runs[run * RUN_NUMBERS];
    const look = runs[run * RUN_NUMBERS + 1];
    const light = coat?.lights[run] ?? UNLIT;
    const isLit = light !== UNLIT && (styles.all[picture] & Style.bare) === 0;
    const style = (look === CLEAR ? styles.clear : styles.all)[picture] | look;
    const withLight = isLit ? ((style | Style.lit) << TEXTURE_BITS) | textures[light] : 0;
    const own = isLit ? withLight : style << TEXTURE_BITS;
    return (own << TEXTURE_BITS) | textures[picture];
  }

  const listFor = (key: number): DrawList => ({
    style: key >> (TEXTURE_BITS * 2),
    texture: key & ((1 << TEXTURE_BITS) - 1),
    light: (key >> TEXTURE_BITS) & ((1 << TEXTURE_BITS) - 1),
    start: 0,
    count: 0,
  });

  const isLaid = ({ runs }: Kept, run: number) =>
    runs[run * RUN_NUMBERS + 1] === CLEAR && (styles.clear[runs[run * RUN_NUMBERS]] & LAID) !== 0;

  /** counts what each list gets, collects the sheets, and says how many of the pieces that is: should they ever have
   *  too many triangles, the farthest are left out */
  function countLists(drawn: Listed, eye: number[]) {
    const laid: Sheet[] = [];
    let left = triangles * 3;
    let count = 0;
    while (count < drawn.count) {
      const kept = shelf.get(drawn.items[count]);
      left -= kept ? cornersOf(kept) : 0;
      if (left < 0) {
        break;
      }

      for (let run = 0; kept && run < kept.runs.length / RUN_NUMBERS; run += 1) {
        if (isLaid(kept, run)) {
          laid.push(sheetOf(kept, run, eye));
        } else {
          const key = keyOf(kept, run);
          const list = lists.get(key) ?? listFor(key);
          list.count += kept.runs[run * RUN_NUMBERS + 3];
          lists.set(key, list);
        }
      }
      count += 1;
    }
    return { count, laid };
  }

  function sheetOf(kept: Kept, run: number, eye: number[]): Sheet {
    const mesh = kept.coat?.centres[run] ?? 0;
    const at = mesh * 3;
    const away = Math.hypot(
      centres[at] - eye[0],
      centres[at + 1] - eye[1],
      centres[at + 2] - eye[2],
    );
    return { kept, run, mesh, away };
  }

  /** from the nearest piece on: what is behind it costs nothing */
  function fillLists(drawn: Listed, count: number) {
    const sorted = [...lists].sort(([one], [other]) => one - other).map(([, list]) => list);
    for (const list of sorted) {
      list.start = total;
      total += list.count;
      list.count = 0;
    }
    solid = sorted.filter(({ style }) => (style & Style.clear) === 0);
    soft = sorted.filter(({ style }) => (style & Style.clear) !== 0);
    for (let i = 0; i < count; i += 1) {
      const kept = shelf.get(drawn.items[i]);
      for (let run = 0; kept && run < kept.runs.length / RUN_NUMBERS; run += 1) {
        const list = isLaid(kept, run) ? undefined : lists.get(keyOf(kept, run));
        if (list) {
          append(kept, run, list);
        }
      }
    }
  }

  function sheetLists(laid: Sheet[]) {
    const found: DrawList[] = [];
    laid.sort((one, other) => other.away - one.away || one.mesh - other.mesh);
    let last = -1;
    for (const { kept, run } of laid) {
      const key = keyOf(kept, run);
      if (key !== last) {
        found.push({ ...listFor(key), start: total });
        last = key;
      }
      const list = found[found.length - 1];
      append(kept, run, list);
      total = list.start + list.count;
    }
    return found;
  }

  function append({ runs, pages }: Kept, run: number, list: DrawList) {
    const from = runs[run * RUN_NUMBERS + 2];
    const count = runs[run * RUN_NUMBERS + 3];
    copyCorners(shelf.corners, { pages, from, count }, { indices, to: list.start + list.count });
    list.count += count;
  }

  return {
    /** `drawn` are pieces from the nearest to the farthest from the eye */
    make(drawn: Listed, textureOf: Uint8Array<ArrayBuffer>, eye: number[]) {
      textures = textureOf;
      lists.clear();
      total = 0;
      const { count, laid } = countLists(drawn, eye);
      fillLists(drawn, count);
      const isDecal = ({ kept, run }: Sheet) =>
        (styles.clear[kept.runs[run * RUN_NUMBERS]] & Style.decal) !== 0;
      decals = sheetLists(laid.filter(isDecal));
      sheets = sheetLists(laid.filter((sheet) => !isDecal(sheet)));
    },
    /** the corners of all triangles, by their place in the list of vertices */
    indices,
    total: () => total,
    /** in the order in which they are drawn: what one does not see through; the decals, which lie on that; what has
     *  soft edges; and what else lies over the map */
    lists: () => ({ solid, decals, soft, sheets }),
    /** the texture that each picture is in */
    textureOf: (picture: number) => textures[picture],
  };
}

const cornersOf = ({ runs }: Kept) => {
  let count = 0;
  for (let run = 0; run < runs.length; run += RUN_NUMBERS) {
    count += runs[run + 3];
  }
  return count;
};

/** how each picture is drawn, on what one does not see through and on the rest */
function stylesOf({ pictures, painted }: Tree) {
  const plain = plainPicture(pictures);
  const all = new Uint16Array(plain + 1);
  const clear = new Uint16Array(plain + 1);
  const translate = (wear: number, bits: [number, number][]) =>
    bits.reduce((style, [from, to]) => style | ((wear & from) === 0 ? 0 : to), 0);
  for (let picture = 0; picture < plain; picture += 1) {
    const wear = pictures.wears?.[picture] ?? 0;
    const row = (pictures.colors?.[picture] ?? 0) * 6;
    const overlay = painted?.colors.subarray(row + 3, row + 6) ?? [];
    const isOverlaid = overlay.some((part) => part !== NEUTRAL);
    all[picture] = translate(wear, WORN) | (isOverlaid ? Style.overlaid : 0);
    clear[picture] = all[picture] | translate(wear, WORN_CLEAR);
  }
  all[plain] = Style.bare;
  clear[plain] = Style.bare;
  return { all, clear };
}

/** the shaders that a map may need, by their bits */
export function shadersFor(tree: Tree) {
  const { all, clear } = stylesOf(tree);
  const { hasAlpha, cuts } = tree.pictures;
  const isLit = (tree.painted?.vertexBytes ?? 0) > 16;
  const found = new Set<number>();

  all.forEach((style, picture) => {
    const looks = [
      hasAlpha[picture] === 1 ? undefined : style,
      cuts[picture] > 0 ? style | Style.cut : undefined,
      hasAlpha[picture] === 1 ? clear[picture] | Style.clear : undefined,
    ];
    for (const look of looks) {
      if (look !== undefined) {
        found.add(look & SHADER_BITS);
        if (isLit && (look & Style.bare) === 0) {
          found.add((look | Style.lit) & SHADER_BITS);
        }
      }
    }
  });
  return [...found];
}
