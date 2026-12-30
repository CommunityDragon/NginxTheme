// Reads a material of a skin's .bin.json: which of the game's shaders draws a part, and the pictures,
// numbers and switches that shader gets. Its names are the game's own; looks.ts draws with them.

import {
  type Amount,
  AT_REST,
  amountOf,
  type Condition,
  conditionOf,
  isTimed,
  never,
} from "./drivers.ts";
import { field, listField, textField } from "./fields.ts";

export interface Material {
  /** the shader's name, without folders: "Outline_Iridescent_Add_Scroll" */
  shader: string;
  /** a PNG under game/ for each of the shader's texture names */
  textures: Map<string, string>;
  /** up to four numbers a name; an empty list stands for zeros */
  values: Map<string, number[]>;
  switches: Map<string, boolean>;
  /** the numbers that change with what the champion does, instead of the ones in `values` */
  changes: Map<string, Amount>;
  /** the textures that others take the place of: the first one whose condition holds */
  swaps: Map<string, Swap[]>;
  /** something of it changes all the time, whatever the champion does */
  isTimed: boolean;
  /** drawn from behind too */
  isTwoSided: boolean;
  /** only drawn from behind, like the hull that is an outline around the rest */
  isInsideOut: boolean;
}

export interface Swap {
  holds: Condition;
  /** a PNG under game/ */
  path: string;
}

/** a path of the game's as it is under game/ here: small letters, textures as .png. A path nobody knows
 *  is a number in brackets, and its file, of the kind that is looked for, is in unknown/ under that number */
export const filePath = (path: string, kind = "png") =>
  path
    .toLowerCase()
    .replace(/^\{([0-9a-f]{16})\}$/, `unknown/$1.${kind}`)
    .replace(/\.(tex|dds|tga)$/, ".png");

const isTexture = (value: unknown): value is string =>
  typeof value === "string" && /\.(tex|dds|tga)$|^\{[0-9a-f]{16}\}$/i.test(value);

export function readMaterial(object: unknown): Material | undefined {
  if (typeof object !== "object" || object === null) {
    return undefined;
  }
  const [technique] = listField(object, "techniques");
  const [pass] = listField(technique, "passes");
  const isMarked = (name: string) => field(field(pass, "shaderMacros"), name) === "1";
  const dynamic = field(object, "dynamicMaterial");
  const changes = listField(dynamic, "parameters").filter(isEnabled);

  return {
    shader: textField(pass, "shader").split("/").at(-1) ?? "",
    textures: readTextures(object),
    values: new Map(
      listField(object, "paramValues").map((entry) => [
        textField(entry, "name"),
        listField(entry, "value").map(Number),
      ]),
    ),
    switches: readSwitches(object),
    changes: new Map(
      changes.map((change) => [textField(change, "name"), amountOf(field(change, "driver"))]),
    ),
    swaps: new Map(
      listField(dynamic, "textures")
        .filter(isEnabled)
        .map((swap) => [textField(swap, "name"), readSwaps(swap)]),
    ),
    isTimed: changes.some(isTimed),
    isTwoSided: field(pass, "cullEnable") === false || isMarked("DOUBLE_SIDED"),
    isInsideOut: field(pass, "windingToCull") === 0,
  };
}

/** one of them may hang on what the champion does. It is part of the shader's code here, so it stays as
 *  it is at rest */
function readSwitches(object: unknown) {
  const switches = new Map<string, boolean>(
    listField(object, "switches").map((entry) => [
      textField(entry, "name"),
      field(entry, "on") !== false,
    ]),
  );
  const change = field(field(object, "dynamicMaterial"), "staticSwitch");
  if (change && isEnabled(change)) {
    switches.set(textField(change, "name"), conditionOf(field(change, "driver"))(AT_REST));
  }
  return switches;
}

const isEnabled = (change: unknown) => field(change, "enabled") !== false;

/** without the ones that never come here, whose pictures need not be loaded */
const readSwaps = (swap: unknown): Swap[] =>
  listField(swap, "options")
    .map((option) => ({
      holds: conditionOf(field(option, "driver")),
      path: filePath(textField(option, "textureName")),
    }))
    .filter(({ holds, path }) => holds !== never && path !== "");

/** older patches call the two fields of a texture otherwise, so they are told apart by what is in them */
function readTextures(object: unknown) {
  const textures = new Map<string, string>();
  for (const sampler of listField(object, "samplerValues")) {
    const texts = Object.entries(sampler as Record<string, unknown>)
      .filter(([name, value]) => name !== "__type" && typeof value === "string")
      .map(([, value]) => value as string);
    const path = texts.find(isTexture);
    const name = texts.find((text) => text !== path);
    if (path && name) {
      textures.set(name, filePath(path));
    }
  }
  return textures;
}

/** the game's plain pictures: they say that a shader's texture is not in use */
const PLAIN = /\/shared\/materials\/(black|white|blank)\.png$/;
export const isPlain = (path: string) => PLAIN.test(path);

/** the plain picture that nothing shows of */
export const isBlank = (path: string) => isPlain(path) && path.endsWith("/blank.png");

/** the names a shader's main texture goes by, the surest first. One shader keeps a mask under "Diffuse"
 *  and the picture under "Main" */
const MAIN_NAMES = [/^main_?tex/i, /^diffuse(_?(texture|color|tex))?$/i, /^diff_/i, /diffuse/i];

/** the texture that looks like the part, for the .glb and for a shader looks.ts does not know. A fire or
 *  a pattern on a black ground is that part's picture. "" when there is none */
export function mainTexture({ textures }: Material): string {
  const byName = [...textures].filter(([name]) => !/alt|sword_?2|\d$/i.test(name));
  const main = MAIN_NAMES.flatMap((pattern) => byName.filter(([name]) => pattern.test(name)));
  const drawn = ["Gradient", "Pattern_01", "Scroll_Texture", "Flipbook", "FlipbookBlend_Tex"]
    .map((name) => textures.get(name) ?? "")
    .filter((path) => path && !path.includes("/shared/"));
  const [found] = main.map(([, path]) => path).filter((path) => !isPlain(path));
  const byFile = [...textures.values()].find((path) => /_(tx_)?cm\./i.test(path));
  return found ?? drawn[0] ?? (main.length > 0 ? main[0][1] : (byFile ?? ""));
}
