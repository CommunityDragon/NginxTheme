// The materials of a map, read from its .materials.bin.json: which picture a mesh wears, its tint, and
// how it is laid over what is behind it. Nine out of ten are no more than that in the game too; the
// others flow, glow or sway there, and stand still here.
import { nameHash } from "../../../lib/scene/name-hash.ts";

/** a cut is the picture's alpha below which nothing is drawn; "add" adds light to what is behind,
 *  "multiply" darkens it */
export interface MapMaterial {
  /** the picture's path under game/, "" for a plain colour */
  picture: string;
  /** what the picture's colours are multiplied with; the last is the strength of the whole */
  tint: number[];
  /** a colour laid over the picture's own first, as skies have it; the middle grey changes nothing */
  overlay: number[];
  cut: number;
  /** "none" for one that draws nothing and only writes a number for others' masks */
  blend: "solid" | "alpha" | "add" | "multiply" | "none";
  /** the number it writes, or the number that others have to have written for it to show */
  marks?: number;
  mask?: Mask;
  isTwoSided: boolean;
  /** the light painted for the map falls on it */
  isLit: boolean;
  /** its colour comes from the place it stands on (grass.ts) */
  isGrass: boolean;
  /** the picture goes on past its edges, across and up */
  repeats: [boolean, boolean];
}

/** a TFT arena writes a number where it has changed: what shows only before or after looks at it */
export interface Mask {
  compare: number;
  number: number;
}

interface SamplerJson {
  TextureName?: string;
  texturePath?: string;
  addressU?: number;
  addressV?: number;
}

interface ParamJson {
  name?: string;
  value?: number[];
}

interface PassJson {
  shader?: string;
  blendEnable?: boolean;
  cullEnable?: boolean;
  srcColorBlendFactor?: number;
  dstColorBlendFactor?: number;
  writeMask?: number;
  stencilEnable?: boolean;
  stencilCompareFunc?: number;
  stencilReferenceVal?: number;
  /** a name instead of the number */
  StencilReferenceId?: string;
  shaderMacros?: Record<string, string>;
}

interface MaterialJson {
  __type?: string;
  switches?: ({ name?: string; on?: boolean } | null)[];
  samplerValues?: (SamplerJson | null)[];
  paramValues?: (ParamJson | null)[];
  shaderMacros?: Record<string, string>;
  techniques?: ({ passes?: (PassJson | null)[] } | null)[];
}

/** what these do can't be shown on its own: a mirror, a mask for another mesh, a blur, a helper's sign */
const LEFT_OUT = /Transition$|PlanarReflection|^PostProcess\/|\/Indicator_/;

/** shaders that leave out what is not solid enough, and how solid that is unless the material says */
const CUTS: [RegExp, number][] = [
  [/AlphaTest_DoubleSided$/, 0.5],
  [/AlphaTest$|TFT_Wind_Simple$|_Island$|TreeCanopy/, 0.3],
];

/** how solid that is for any other shader that is told to do so */
const MASKED_CUT = 0.3;

/** the names of a picture's own colours among a material's pictures, the likeliest first */
const PICTURES = [/^diffuse_?texture$/i, /diffuse/i, /_MainTex|Top_Texture|ColorTexture/i];
/** the tints and what they count for: the game's 0.5 leaves a colour as it is */
const TINTS: Record<string, number> = { TintColor: 2, BaseTex_TintColor: 2, Color_Multiply: 1 };

/** the shader of bushes, which bend as someone walks through */
const GRASS = /VertexDeform$/;

/** the game's numbers for how much counts of a picture and of what is behind it */
const Factor = { zero: 0, one: 1, behind: 4 };
/** the bits of a pass that writes red, green or blue */
const COLORS = 7;

/** the game's numbers for comparing a mask's number with the one that is written */
const Compare = {
  always: 0,
  less: 2,
  lessOrEqual: 3,
  greater: 4,
  greaterOrEqual: 5,
  equal: 6,
  notEqual: 7,
};

/** the game's number for a picture that ends at its edges */
const CLAMP = 1;

export const NO_OVERLAY = [0.5, 0.5, 0.5];

const MARKER: MapMaterial = {
  picture: "",
  tint: [1, 1, 1, 1],
  overlay: NO_OVERLAY,
  cut: 0,
  blend: "none",
  isTwoSided: false,
  isLit: false,
  isGrass: false,
  repeats: [false, false],
};

/** the path a texture's picture has under game/; one whose name nobody knows is there by its checksum */
export const picturePath = (file: string) =>
  file
    .toLowerCase()
    .replace(/^\{([\da-f]{16})\}$/, "unknown/$1.png")
    .replace(/\.(tex|dds)$/, ".png");

/** the map's materials by the hash of their names */
export function readMaterials(bin: Record<string, unknown>): Map<number, MapMaterial> {
  const materials = new Map<number, MapMaterial>();
  for (const [name, value] of Object.entries(bin)) {
    const json = value as MaterialJson | null;
    if (json?.__type === "StaticMaterialDef") {
      const material = readMaterial(json);
      if (material) {
        materials.set(nameHash(name), material);
      }
    }
  }
  return materials;
}

function readMaterial(json: MaterialJson): MapMaterial | undefined {
  const pass = json.techniques?.[0]?.passes?.[0] ?? {};
  const shader = (pass.shader ?? "").replace(/^Shaders\//, "");
  const samplers = (json.samplerValues ?? []).filter((sampler) => sampler !== null);
  const sampler = pictureOf(samplers);
  if (((pass.writeMask ?? COLORS) & COLORS) === 0) {
    return { ...MARKER, marks: numberOf(pass) };
  }
  if (LEFT_OUT.test(shader) || !sampler) {
    return undefined;
  }

  const params = new Map((json.paramValues ?? []).map((param) => [param?.name, param?.value]));
  const macros = { ...json.shaderMacros, ...pass.shaderMacros };
  const [, usualCut] =
    CUTS.find(([name]) => name.test(shader)) ??
    (macros.FEATURE_MASKED === "1" ? [shader, MASKED_CUT] : []);
  const cut = params.get("AlphaTestValue") ?? params.get("Opacity_Clip");
  return {
    picture: picturePath(sampler.texturePath ?? ""),
    tint: tintOf(params, shader),
    overlay:
      (isOn(json, "USE_COLOR_BLEND") && params.get("Color_Blend")?.slice(0, 3)) || NO_OVERLAY,
    cut: usualCut === undefined ? 0 : (cut?.[0] ?? usualCut),
    blend: blendOf(pass),
    mask: pass.stencilEnable
      ? { compare: pass.stencilCompareFunc ?? Compare.always, number: numberOf(pass) }
      : undefined,
    isTwoSided: pass.cullEnable === false,
    isLit: !("NO_BAKED_LIGHTING" in macros),
    isGrass: GRASS.test(shader) && isOn(json, "USE_GRASS_TINT_MAP"),
    repeats: [sampler.addressU !== CLAMP, sampler.addressV !== CLAMP],
  };
}

/** a switch that is there is on, unless it says otherwise */
const isOn = ({ switches = [] }: MaterialJson, wanted: string) =>
  switches.some((option) => option?.name === wanted && option.on !== false);

function pictureOf(samplers: SamplerJson[]) {
  const named = PICTURES.flatMap((pattern) =>
    samplers.filter(({ TextureName }) => pattern.test(TextureName ?? "")),
  );
  return [...named, ...samplers].find(({ texturePath }) => texturePath);
}

function tintOf(params: Map<string | undefined, number[] | undefined>, shader: string) {
  for (const [name, factor] of Object.entries(TINTS)) {
    const value = params.get(name);
    if (value) {
      // grass has its tint as it is
      const scale = GRASS.test(shader) ? 1 : factor;
      return [...value.slice(0, 3).map((part) => part * scale), 1];
    }
  }
  return [1, 1, 1, 1];
}

function blendOf(pass: PassJson) {
  const { srcColorBlendFactor: own = Factor.one, dstColorBlendFactor: other = Factor.zero } = pass;
  if (pass.blendEnable && own === Factor.behind) {
    return "multiply";
  }
  // many say they mix and then take nothing of what is behind
  if (!pass.blendEnable || other === Factor.zero) {
    return "solid";
  }
  return other === Factor.one ? "add" : "alpha";
}

const numberOf = ({ StencilReferenceId: id, stencilReferenceVal: value = 0 }: PassJson) =>
  id ? nameHash(id) : value;

/** whether something with this mask shows where `written` is */
export function passes(mask: Mask | undefined, written: number) {
  switch (mask?.compare) {
    case Compare.less:
      return mask.number < written;
    case Compare.lessOrEqual:
      return mask.number <= written;
    case Compare.greater:
      return mask.number > written;
    case Compare.greaterOrEqual:
      return mask.number >= written;
    case Compare.equal:
      return mask.number === written;
    case Compare.notEqual:
      return mask.number !== written;
    default:
      return true;
  }
}
