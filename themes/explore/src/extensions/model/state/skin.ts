// Reads a skin's .bin.json (game/data/characters/<name>/skins/skin<n>.bin.json): which files its model
// is made of, which texture each part of the mesh wears, and which parts the game hides at first.
// Field names changed with the patches (material, Material), so they are read in any case.

import { field, listField, textField } from "./fields.ts";
import { filePath, type Material, mainTexture, readMaterial } from "./materials/material.ts";

/** a .bin.json: its objects by path */
export type BinJson = Record<string, unknown>;

/** one model of a skin. Every path is under game/, in small letters, a texture's as the PNG it was
 *  exported to */
export interface SkinModel {
  /** what tells it from the skin's other models ("magma"), "" for the only one */
  name: string;
  mesh: string;
  skeleton: string;
  /** the texture of the parts not in `textures`, and what else they are drawn with */
  texture: string;
  material: Material | undefined;
  /** by the part's name in small letters */
  textures: Map<string, string>;
  /** what else a part in `textures` is drawn with */
  materials: Map<string, Material>;
  /** the parts the game hides until something shows them, in small letters */
  hidden: Set<string>;
  /** the parts in the order the game draws them, in small letters; the others come first */
  order: string[];
}

/** what a skin's .bin.json says */
export interface Skin {
  /** the skin's own model first, then its other forms (Elementalist Lux has ten) */
  models: SkinModel[];
  /** the .bin.json that lists its animations, "" for none */
  animations: string;
}

/** the file a link to another .bin's object is in: "Characters/Ahri/Animations/Skin0" */
export const linkedBin = (link: string) => (link ? `data/${link.toLowerCase()}.bin.json` : "");

/** the skin the file is about; undefined when it names no mesh. `elsewhere` finds a material that is not
 *  in the file */
export function readSkin(
  bin: BinJson,
  elsewhere: (link: string) => unknown = () => undefined,
): Skin | undefined {
  const materialAt = (link: string) => readMaterial(link && (bin[link] ?? elsewhere(link)));
  const objects = Object.values(bin);
  const main = objects.find((object) =>
    textField(field(object, "skinMeshProperties"), "simpleSkin"),
  );
  if (main === undefined) {
    return undefined;
  }

  const own = readModel(field(main, "skinMeshProperties"), materialAt);
  // the forms a skin changes into; one with the skin's own mesh only shows and hides parts of it
  const forms = objects
    .map((object) => field(field(object, "mGearData"), "skinMeshProperties"))
    .filter((mesh) => textField(mesh, "simpleSkin") !== "")
    .map((mesh) => readModel(mesh, materialAt))
    .filter((form) => form.mesh !== own.mesh);
  return {
    models: nameModels([own, ...forms]),
    animations: linkedBin(textField(field(main, "skinAnimationProperties"), "animationGraphData")),
  };
}

/** whether a part has a material that is not in the skin's own file */
export function hasMaterialsElsewhere(bin: BinJson) {
  return Object.values(bin)
    .map((object) => field(object, "skinMeshProperties"))
    .flatMap((mesh) => [mesh, ...listField(mesh, "materialOverride")])
    .map((wearer) => textField(wearer, "material"))
    .some((link) => link !== "" && bin[link] === undefined);
}

function readModel(mesh: unknown, materialAt: (link: string) => Material | undefined): SkinModel {
  const textures = new Map<string, string>();
  const materials = new Map<string, Material>();
  for (const override of listField(mesh, "materialOverride")) {
    const part = textField(override, "submesh").toLowerCase();
    const material = materialAt(textField(override, "material"));
    const texture = filePath(textField(override, "texture")) || (material && mainTexture(material));
    if (texture) {
      textures.set(part, texture);
    }
    if (material) {
      materials.set(part, material);
    }
  }

  const whole = materialAt(textField(mesh, "material"));
  return {
    name: "",
    mesh: filePath(textField(mesh, "simpleSkin"), "skn"),
    skeleton: filePath(textField(mesh, "skeleton"), "skl"),
    // a skin with a material may still name the texture of the champion it was made from
    texture: (whole && mainTexture(whole)) || filePath(textField(mesh, "texture")),
    material: whole,
    textures,
    materials,
    hidden: new Set(partNames(textField(mesh, "initialSubmeshToHide"))),
    order: partNames(textField(mesh, "submeshRenderOrder")),
  };
}

/** "Tail_Large Body_Proxy" as its names; some skins put commas between them */
const partNames = (names: string) =>
  names
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);

/** names each model after what its mesh's file name has and the first one's has not; the ones that
 *  share a file name after their folder ("luxdark" is "dark") */
function nameModels(models: SkinModel[]): SkinModel[] {
  const character = models[0].mesh.split("/")[2] ?? "";
  const wordsOf = ({ mesh }: SkinModel) =>
    (mesh.split("/").at(-1) ?? "").replace(".skn", "").split("_");
  const common = wordsOf(models[0]);
  return models.map((model, i) => {
    if (i === 0) {
      return model;
    }
    const own = wordsOf(model).filter((word) => !common.includes(word));
    const name = own.join(" ") || (model.mesh.split("/")[2] ?? "");
    return { ...model, name: name.replace(character, "") || String(i + 1) };
  });
}
