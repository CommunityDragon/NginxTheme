// What a part of a .glb is made of, in each of the colours that the file has: its pictures by what they say, and
// the numbers beside them. How that looks is up to what draws it.
import type { GlbFile, GltfMaterial, GltfPrimitive } from "./glb-reader.ts";

/** what a picture says: the colour, how rough and how much of metal, the relief, what light does not reach,
 *  and what glows */
export type PictureUse = "colour" | "metal" | "relief" | "shade" | "glow";

export interface Surface {
  /** the numbers of its pictures in the file */
  pictures: Partial<Record<PictureUse, number>>;
  /** red, green, blue and how solid: times the colour's picture */
  tint: number[];
  rough: number;
  metal: number;
  /** how deep the relief is */
  relief: number;
  /** red, green and blue of what glows, as strong as it does */
  glow: number[];
  /** its colours are painted on: no light falls on it */
  isPainted: boolean;
  /** `cut` is there from so much alpha on, `clear` lets through what is behind it */
  look: "solid" | "cut" | "clear";
  cut: number;
  isOneSided: boolean;
}

const WHITE = [1, 1, 1, 1];
const BLACK = [0, 0, 0];

/** what a material of the file says */
export function surfaceOf(file: GlbFile, material: GltfMaterial): Surface {
  const { textures = [] } = file.json;
  const {
    pbrMetallicRoughness: body = {},
    normalTexture,
    occlusionTexture,
    emissiveTexture,
    emissiveFactor = BLACK,
    alphaMode = "OPAQUE",
    alphaCutoff = 0.5,
    doubleSided = false,
    extensions = {},
  } = material;
  const pictureOf = (link: { index: number } | undefined) => link && textures[link.index].source;
  const strength = extensions.KHR_materials_emissive_strength?.emissiveStrength ?? 1;

  return {
    pictures: {
      colour: pictureOf(body.baseColorTexture),
      metal: pictureOf(body.metallicRoughnessTexture),
      relief: pictureOf(normalTexture),
      shade: pictureOf(occlusionTexture),
      glow: pictureOf(emissiveTexture),
    },
    tint: body.baseColorFactor ?? WHITE,
    rough: body.roughnessFactor ?? 1,
    metal: body.metallicFactor ?? 1,
    relief: normalTexture?.scale ?? 1,
    glow: emissiveFactor.map((share) => share * strength),
    isPainted: extensions.KHR_materials_unlit !== undefined,
    look: ({ OPAQUE: "solid", MASK: "cut", BLEND: "clear" } as const)[alphaMode],
    cut: alphaCutoff,
    isOneSided: !doubleSided,
  };
}

/** the number of the material that a part has in a colour: its own when the colour does not change it */
function materialIn({ material, extensions }: GltfPrimitive, variant: number) {
  const { mappings = [] } = extensions?.KHR_materials_variants ?? {};
  return mappings.find(({ variants }) => variants.includes(variant))?.material ?? material;
}

/** the surfaces of all parts in a colour; the file's first one when it does not have that */
export function surfacesOf<Part>(
  file: GlbFile,
  primitives: Map<Part, GltfPrimitive>,
  colour: string,
): Map<Part, Surface> {
  const { materials = [], extensions } = file.json;
  const variants = extensions?.KHR_materials_variants?.variants ?? [];
  const variant = Math.max(
    0,
    variants.findIndex(({ name }) => name === colour),
  );

  const surfaces = new Map<Part, Surface>();
  for (const [part, primitive] of primitives) {
    const material = materials[materialIn(primitive, variant) ?? -1] ?? {};
    surfaces.set(part, surfaceOf(file, material));
  }
  return surfaces;
}
