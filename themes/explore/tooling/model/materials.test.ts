// How the parts of a model that have a material are drawn. Whether the shaders compile only a browser
// can tell: "node tooling/model/looks.ts --page out.html" writes a page for that.
import assert from "node:assert/strict";
import { test } from "node:test";
import { LOOKS } from "../../src/extensions/model/state/materials/looks.ts";
import {
  filePath,
  type Material,
  mainTexture,
  readMaterial,
} from "../../src/extensions/model/state/materials/material.ts";
import {
  fragmentOf,
  isMoving,
  lookOf,
  picturesOf,
  valuesOf,
} from "../../src/extensions/model/state/materials/shader.ts";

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
  const paths = new Map(picturesOf(look, material).map(({ name, path }) => [name, path]));
  assert.equal(paths.get("Main_Texture"), "assets/characters/gwen/gwen_tx_cm.png");
  assert.equal(paths.get("MatCap_Tex"), "");
  assert.ok(valuesOf(look, material).every(({ value }) => value.length === 4));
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
    for (const name of [...Object.keys(look.textures), ...Object.keys(look.values)]) {
      assert.ok(new RegExp(`\\b${name}\\b`).test(look.code), `${shader}: ${name} is not used`);
    }
  }
});

test("fire moves on its own, a plain skin does not", () => {
  assert.equal(isMoving(LOOKS.Aspect), true);
  assert.equal(isMoving(LOOKS.Diffuse_Alpha), false);
});
