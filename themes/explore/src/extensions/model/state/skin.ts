// Reads a skin's .bin.json (game/data/characters/<name>/skins/skin<n>.bin.json): which files its model
// is made of, which texture each part of the mesh wears, and which parts the game hides at first.
// Field names changed with the patches (material, Material), so they are read in any case.

/** a .bin.json: its objects by path */
export type BinJson = Record<string, unknown>;
type Fields = Record<string, unknown>;

/** one model of a skin. Every path is under game/, in small letters, a texture's as the PNG it was
 *  exported to */
export interface SkinModel {
  /** what tells it from the skin's other models ("magma"), "" for the only one */
  name: string;
  mesh: string;
  skeleton: string;
  /** the texture of the parts not in `textures` */
  texture: string;
  /** by the part's name in small letters */
  textures: Map<string, string>;
  /** the parts the game hides until something shows them, in small letters */
  hidden: Set<string>;
}

/** what a skin's .bin.json says */
export interface Skin {
  /** the skin's own model first, then its other forms (Elementalist Lux has ten) */
  models: SkinModel[];
  /** the .bin.json that lists its animations, "" for none */
  animations: string;
}

/** a field, whatever the case of its first letters */
function field(object: unknown, name: string): unknown {
  if (typeof object !== "object" || object === null) {
    return undefined;
  }
  const wanted = name.toLowerCase();
  const key = Object.keys(object).find((candidate) => candidate.toLowerCase() === wanted);
  return key === undefined ? undefined : (object as Fields)[key];
}

const textField = (object: unknown, name: string) => {
  const value = field(object, name);
  return typeof value === "string" ? value : "";
};

const listField = (object: unknown, name: string) => {
  const value = field(object, name);
  return Array.isArray(value) ? value : [];
};

/** a path of the game's as it is under game/ here: small letters, textures as .png */
export const filePath = (path: string) => path.toLowerCase().replace(/\.(tex|dds|tga)$/, ".png");

/** the file a link to another .bin's object is in: "Characters/Ahri/Animations/Skin0" */
export const linkedBin = (link: string) => (link ? `data/${link.toLowerCase()}.bin.json` : "");

/** the skin the file is about; undefined when it names no mesh */
export function readSkin(bin: BinJson): Skin | undefined {
  const objects = Object.values(bin);
  const main = objects.find((object) =>
    textField(field(object, "skinMeshProperties"), "simpleSkin"),
  );
  if (main === undefined) {
    return undefined;
  }

  const own = readModel(field(main, "skinMeshProperties"), bin);
  // the forms a skin changes into; one with the skin's own mesh only shows and hides parts of it
  const forms = objects
    .map((object) => field(field(object, "mGearData"), "skinMeshProperties"))
    .filter((mesh) => textField(mesh, "simpleSkin") !== "")
    .map((mesh) => readModel(mesh, bin))
    .filter((form) => form.mesh !== own.mesh);
  return {
    models: nameModels([own, ...forms]),
    animations: linkedBin(textField(field(main, "skinAnimationProperties"), "animationGraphData")),
  };
}

function readModel(mesh: unknown, bin: BinJson): SkinModel {
  const textures = new Map<string, string>();
  for (const override of listField(mesh, "materialOverride")) {
    const texture = textureOf(override, bin);
    if (texture) {
      textures.set(textField(override, "submesh").toLowerCase(), texture);
    }
  }
  return {
    name: "",
    mesh: filePath(textField(mesh, "simpleSkin")),
    skeleton: filePath(textField(mesh, "skeleton")),
    texture: textureOf(mesh, bin),
    textures,
    hidden: new Set(partNames(textField(mesh, "initialSubmeshToHide"))),
  };
}

/** "Tail_Large Body_Proxy" as its names; some skins put commas between them */
const partNames = (names: string) =>
  names
    .toLowerCase()
    .split(/[\s,]+/)
    .filter(Boolean);

/** the texture of a mesh or of one of its parts: its own, else the main one of its material */
function textureOf(owner: unknown, bin: BinJson) {
  const own = textField(owner, "texture");
  return filePath(own || materialTexture(bin[textField(owner, "material")]));
}

/** a material names several textures (masks, noise, the look of another state). The one that looks
 *  like the model is its diffuse one; a second look is an "Alt_" or has a number */
function materialTexture(material: unknown) {
  const samplers = listField(material, "samplerValues").map((sampler) => {
    const values = Object.values(sampler as Fields).filter((value) => typeof value === "string");
    const path = values.find((value) => /\.(tex|dds|tga)$/i.test(value)) ?? "";
    const label = values.filter((value) => value !== path).join(" ");
    return { label, path };
  });
  const isMain = ({ label }: { label: string }) => /diffuse/i.test(label) && !/alt|\d/i.test(label);
  const found =
    samplers.find(isMain) ??
    samplers.find(({ label }) => /diffuse/i.test(label)) ??
    samplers.find(({ path }) => /_(tx_)?cm\./i.test(path));
  return found?.path ?? "";
}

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
