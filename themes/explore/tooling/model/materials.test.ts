// How the parts of a model that have a material are drawn. Whether the shaders compile only a browser
// can tell: "node tooling/model/looks.ts --page out.html" writes a page for that.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AT_REST } from "../../src/lib/character/drivers.ts";
import {
  filePath,
  type Material,
  mainTexture,
  readMaterial,
} from "../../src/lib/character/material.ts";
import { LOOKS } from "../../src/lib/character/materials/looks.ts";
import {
  fragmentOf,
  isMoving,
  isWhole,
  lookOf,
  opacityOf,
  picturesOf,
  valuesOf,
} from "../../src/lib/character/materials/shader.ts";

const PACKED = "AlphaBlend_Additive_Scroll_Packed";

const sampler = (TextureName: string, texturePath: string) => ({ TextureName, texturePath });

/** a body as the game's packed shader has it: "Diffuse" is a mask, and "Main" the picture */
const BODY = {
  samplerValues: [
    sampler("Diffuse_Texture", "ASSETS/Characters/Gwen/Gwen_Mask.tex"),
    sampler("Main_Texture", "ASSETS/Characters/Gwen/Gwen_TX_CM.tex"),
    sampler("MatCap_Tex", "ASSETS/Shared/Materials/black.tex"),
  ],
  paramValues: [{ name: "TintColor", value: [1, 0.5] }, { name: "OutlineSize" }],
  switches: [{ name: "MATCAP_ON", on: false }, { name: "MAINTEX_ON" }],
  techniques: [{ passes: [{ shader: `Shaders/SkinnedMesh/${PACKED}`, cullEnable: false }] }],
};

function read(object: unknown): Material {
  const material = readMaterial(object);
  assert.ok(material);
  return material;
}

test("a material: its shader, textures, numbers and switches", () => {
  const material = read(BODY);
  assert.equal(material.shader, PACKED);
  assert.equal(material.textures.get("Main_Texture"), "assets/characters/gwen/gwen_tx_cm.png");
  assert.deepEqual(material.values.get("TintColor"), [1, 0.5]);
  assert.deepEqual([...material.switches.values()], [false, true]);
  assert.equal(material.isTwoSided, true);
});

test("an outline's hull is drawn from behind only", () => {
  const passes = [{ shader: "Shaders/SkinnedMesh/HKG_Outline", windingToCull: 0 }];
  assert.equal(read({ ...BODY, techniques: [{ passes }] }).isInsideOut, true);
  assert.equal(read(BODY).isInsideOut, false);
});

test("a path nobody knows is a file under its number", () => {
  assert.equal(filePath("{1a416de74f3aecf9}", "anm"), "unknown/1a416de74f3aecf9.anm");
  assert.equal(filePath("{DB27C89EDF9A9C38}"), "unknown/db27c89edf9a9c38.png");
});

test("the main texture is the picture, not a mask or a plain colour", () => {
  assert.equal(mainTexture(read(BODY)), "assets/characters/gwen/gwen_tx_cm.png");
  const fire = [
    sampler("Diffuse_Texture", "ASSETS/Shared/Materials/black.tex"),
    sampler("Gradient", "ASSETS/Characters/Ahri/Fire.tex"),
  ];
  assert.equal(mainTexture(read({ samplerValues: fire })), "assets/characters/ahri/fire.png");
});

test("a look asks for the pictures its switches need, and not for plain ones", () => {
  const material = read(BODY);
  const look = lookOf(material);
  assert.ok(look);
  const paths = new Map(
    picturesOf(look, material).map(({ name, sources }) => [name, sources[0].path]),
  );
  assert.equal(paths.get("Main_Texture"), "assets/characters/gwen/gwen_tx_cm.png");
  assert.equal(paths.get("MatCap_Tex"), "");
  assert.ok(valuesOf(look, material).every(({ at }) => at(AT_REST).length === 4));
});

test("every look has each texture, number and switch it names", () => {
  for (const [shader, look] of Object.entries(LOOKS)) {
    const code = fragmentOf(look, read({ ...BODY, samplerValues: [] }));
    const declared = new Set(
      [...code.matchAll(/(?:uniform \w+|const bool) (\w+)/g)].map((found) => found[1]),
    );
    const used = look.code.match(/\b[A-Za-z]+(?:_[A-Za-z0-9]+)+\b|\b[A-Z][A-Z0-9]{4,}\b/g) ?? [];
    for (const name of used.filter((word) => !word.startsWith("gl_"))) {
      assert.ok(declared.has(name), `${shader}: ${name}`);
    }
    const { alphaSwitch } = look;
    assert.ok(!alphaSwitch || look.code.includes(alphaSwitch), `${shader}: ${alphaSwitch}`);
    for (const name of [...Object.keys(look.textures), ...Object.keys(look.values)]) {
      assert.ok(new RegExp(`\\b${name}\\b`).test(look.code), `${shader}: ${name} is not used`);
    }
  }
});

test("a picture's alpha counts only where the shader takes it for how solid the part is", () => {
  const wears = (shader: string, switches: object[] = []) =>
    isWhole(
      read({ switches, techniques: [{ passes: [{ shader: `Shaders/SkinnedMesh/${shader}` }] }] }),
    );
  assert.equal(wears(PACKED), false);
  assert.equal(wears("Unheard_Of"), false);
  assert.equal(wears("ScrollingUVs_Evelynn"), true);
  assert.equal(wears("HKG_Diff_Flowmap_Bloom"), true);
  assert.equal(wears("Diffuse_Bloom"), true);
  assert.equal(wears("Diffuse_Bloom", [{ name: "USE_ALPHA" }]), false);
});

test("fire moves on its own, a plain skin does not", () => {
  const material = read(BODY);
  assert.equal(isMoving(LOOKS.Aspect, material), true);
  assert.equal(isMoving(LOOKS.Diffuse_Alpha, material), false);
  assert.equal(isMoving(LOOKS.Diffuse_Alpha, { ...material, isTimed: true }), true);
});

test("what a material changes with what the champion does", () => {
  const recalls = {
    __type: "IsAnimationPlayingDynamicMaterialBoolDriver",
    mAnimationNames: ["Recall"],
  };
  const enraged = { __type: "HasBuffDynamicMaterialBoolDriver", mScriptName: "GwenR" };
  const option = (driver: unknown, name: string) => ({ driver, textureName: `ASSETS/${name}.tex` });
  const material = read({
    ...BODY,
    dynamicMaterial: {
      parameters: [
        { name: "TintColor", driver: { __type: "LerpMaterialDriver", mBoolDriver: enraged } },
        { name: "MaskStrength", driver: { __type: "DistanceToPlayerMaterialFloatDriver" } },
        { name: "OutlineSize", enabled: false, driver: { __type: "FloatLiteralMaterialDriver" } },
      ],
      textures: [
        { name: "Main_Texture", options: [option(enraged, "Rage"), option(recalls, "Home")] },
      ],
      staticSwitch: {
        name: "MAINTEX_ON",
        driver: { __type: "NotMaterialDriver", mDriver: enraged },
      },
    },
  });
  assert.deepEqual([...material.changes.keys()], ["TintColor", "MaskStrength"]);
  assert.equal(material.switches.get("MAINTEX_ON"), true);

  const values = new Map(valuesOf(LOOKS[PACKED], material).map(({ name, at }) => [name, at]));
  assert.deepEqual(values.get("TintColor")?.(AT_REST), [0, 0, 0, 0]);
  assert.deepEqual(values.get("MaskStrength")?.(AT_REST), [1, 0, 0, 0]);

  const main = picturesOf(LOOKS[PACKED], material).find(({ name }) => name === "Main_Texture");
  const pathAt = (clip: string) =>
    main?.sources.find(({ holds }) => holds({ ...AT_REST, clip }))?.path;
  assert.equal(main?.sources.length, 2);
  assert.equal(pathAt("Recall"), "assets/home.png");
  assert.equal(pathAt("Idle1"), "assets/characters/gwen/gwen_tx_cm.png");
});

test("a box that is only there to be clicked on shows nothing", () => {
  const box = (alpha: object) => {
    const passes = [{ shader: "Shaders/SkinnedMesh/Diffuse_Alpha" }];
    const paramValues = [{ name: "Alpha", ...alpha }];
    return readMaterial({ techniques: [{ passes }], paramValues }) as Material;
  };
  // the game leaves zeros out
  assert.equal(opacityOf(box({})), 0);
  assert.equal(opacityOf(box({ value: [0.5, 0, 0, 0] })), 0.5);
});
