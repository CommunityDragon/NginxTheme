// Reads a material of a skin's .bin.json: which of the game's shaders draws a part, and the pictures,
// numbers and switches that shader gets. Its names are the game's own; looks.ts draws with them.

type Fields = Record<string, unknown>;

export interface Material {
  /** the shader's name, without folders: "Outline_Iridescent_Add_Scroll" */
  shader: string;
  /** a PNG under game/ for each of the shader's texture names */
  textures: Map<string, string>;
  /** up to four numbers a name; an empty list stands for zeros */
  values: Map<string, number[]>;
  switches: Map<string, boolean>;
  /** drawn from behind too */
  isTwoSided: boolean;
}

/** a field, whatever the case of its letters: names changed with the patches (material, Material) */
export function field(object: unknown, name: string): unknown {
  if (typeof object !== "object" || object === null) {
    return undefined;
  }
  const wanted = name.toLowerCase();
  const key = Object.keys(object).find((candidate) => candidate.toLowerCase() === wanted);
  return key === undefined ? undefined : (object as Fields)[key];
}

export const textField = (object: unknown, name: string) => {
  const value = field(object, name);
  return typeof value === "string" ? value : "";
};

export const listField = (object: unknown, name: string) => {
  const value = field(object, name);
  return Array.isArray(value) ? value : [];
};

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

  return {
    shader: textField(pass, "shader").split("/").at(-1) ?? "",
    textures: readTextures(object),
    values: new Map(
      listField(object, "paramValues").map((entry) => [
        textField(entry, "name"),
        listField(entry, "value").map(Number),
      ]),
    ),
    switches: new Map(
      listField(object, "switches").map((entry) => [
        textField(entry, "name"),
        field(entry, "on") !== false,
      ]),
    ),
    isTwoSided: field(pass, "cullEnable") === false || isMarked("DOUBLE_SIDED"),
  };
}

/** older patches call the two fields of a texture otherwise, so they are told apart by what is in them */
function readTextures(object: unknown) {
  const textures = new Map<string, string>();
  for (const sampler of listField(object, "samplerValues")) {
    const texts = Object.entries(sampler as Fields)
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
