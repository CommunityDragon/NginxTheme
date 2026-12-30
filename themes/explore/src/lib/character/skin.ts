// Reads a skin's .bin.json (game/data/characters/<name>/skins/skin<n>.bin.json): which files its model
// is made of, which texture each part of the mesh wears, and which parts the game hides at first.
// Field names changed with the patches (material, Material), so they are read in any case.

import { nameHash } from "../scene/name-hash.ts";
import { field, listField, numberField, textField } from "./fields.ts";
import { filePath, type Material, mainTexture, readMaterial } from "./material.ts";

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
  /** how much larger the game shows it than its mesh is, 0 for something nobody should see */
  scale: number;
  /** the parts in the order the game draws them, in small letters; the others come first */
  order: string[];
}

/** a mesh that no skin describes */
export const bareLook = (mesh: string, skeleton: string): SkinModel => ({
  name: "",
  mesh,
  skeleton,
  texture: "",
  material: undefined,
  textures: new Map(),
  materials: new Map(),
  hidden: new Set(),
  scale: 1,
  order: [],
});

/** what a skin's .bin.json says */
export interface Skin {
  /** the skin's own model first, then its other forms (Elementalist Lux has ten) */
  models: SkinModel[];
  /** the .bin.json that lists its animations, "" for none */
  animations: string;
}

/** a character has fewer skins than this, the animals and turrets included */
const MOST_SKINS = 400;

/** the files a skin's file says it needs: "DATA/Characters/PetDuckbill/Animations/BattleAcademia.bin" */
const linkedFiles = ({ __linked }: BinJson) =>
  (Array.isArray(__linked) ? __linked.map(String) : []).map((file) =>
    file
      .toLowerCase()
      .replace(/^data\//, "")
      .replace(/\.bin$/, ""),
  );

/** the file with the animations a skin links to: "Characters/Ahri/Animations/Skin0". Some files have the
 *  link's number instead ("{1cc9362b}"): then it is one of the files the skin needs, or one of the lists of
 *  the character whose mesh it is */
function animationsFile(bin: BinJson, link: string, mesh: string) {
  const folder = `characters/${mesh.split("/")[2]}/animations`;
  const ofSkins = Array.from({ length: MOST_SKINS }, (_, skin) => `${folder}/skin${skin}`);
  const path = link.startsWith("{")
    ? [...linkedFiles(bin), ...ofSkins].find((candidate) => nameHash(candidate) === nameHash(link))
    : link.toLowerCase();
  return path ? `data/${path}.bin.json` : "";
}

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
    animations: animationsFile(
      bin,
      textField(field(main, "skinAnimationProperties"), "animationGraphData"),
      own.mesh,
    ),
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
    scale: numberField(mesh, "skinScale", 1),
    order: partNames(textField(mesh, "submeshRenderOrder")),
  };
}

/** the model with whole paths: old patches say "SRU_Baron.skn" for a file in the skin's own folder */
export function withWholePaths(model: SkinModel, character: string, skin: number): SkinModel {
  const own = skin === 0 ? "base" : `skin${String(skin).padStart(2, "0")}`;
  const whole = (path: string) =>
    path === "" || path.includes("/") ? path : `data/characters/${character}/skins/${own}/${path}`;
  return {
    ...model,
    mesh: whole(model.mesh),
    skeleton: whole(model.skeleton),
    texture: whole(model.texture),
    textures: new Map([...model.textures].map(([part, path]) => [part, whole(path)])),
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
