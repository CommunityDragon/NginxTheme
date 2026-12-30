// How the effects are drawn (src/lib/effects/painter.ts), with a stand-in for the
// graphics card that remembers which texture each of its units holds.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readEffect } from "../../src/lib/effects/definition.ts";
import { type Assets, createPainter, type SkinnedMesh } from "../../src/lib/effects/painter.ts";
import { advance, startEffect } from "../../src/lib/effects/simulation.ts";
import { identity, placeAt } from "../../src/lib/effects/space.ts";

/** the units the shaders read an effect's picture and the joints' matrices from */
const [PICTURE_UNIT, POSE_UNIT] = [0, 4];

/** what is in a texture: a picture, or the joints' matrices */
interface Texture {
  holds?: string;
}

/** says what the two units hold at every mesh that is drawn */
function createCard() {
  const units: (Texture | null)[] = [];
  const drawn: (string | undefined)[][] = [];
  let active = 0;
  const known: Record<string, unknown> = {
    createTexture: (): Texture => ({}),
    activeTexture(unit: number) {
      active = unit;
    },
    bindTexture(_: number, texture: Texture | null) {
      units[active] = texture;
    },
    texImage2D(...given: unknown[]) {
      (units[active] as Texture).holds = given.at(-1) instanceof Float32Array ? "pose" : "picture";
    },
    drawElements: () => drawn.push([PICTURE_UNIT, POSE_UNIT].map((unit) => units[unit]?.holds)),
    getProgramParameter: () => true,
    getShaderParameter: () => true,
    TEXTURE0: 0,
  };
  const gl = new Proxy(known, { get: (card, name: string) => card[name] ?? (() => ({})) });
  return { gl: gl as unknown as WebGL2RenderingContext, drawn };
}

/** the card lets go of it once it has it */
const PICTURE = { close: () => undefined } as ImageBitmap;
const PART = { name: "Body", firstIndex: 0, indexCount: 3 };

const oneCorner = {
  positions: new Float32Array(3),
  normals: new Float32Array(3),
  uvs: new Float32Array(2),
  influences: new Uint8Array(4),
  weights: new Float32Array(4),
  indices: new Uint32Array(3),
  parts: [PART],
};
const OWN = {
  mesh: oneCorner,
  skeleton: { joints: [], influences: [0] },
  parts: [PART],
  matricesAt: () => identity(),
  jointAt: () => undefined,
} as unknown as SkinnedMesh;

test("a picture that has just arrived and the pose of a mesh with joints keep out of each other's way", () => {
  const effect = readEffect({
    particleName: "Test",
    complexEmitterDefinitionData: [
      {
        emitterName: "One",
        isSingleParticle: true,
        texture: "beam.tex",
        primitive: {
          mMesh: { mMeshName: "beam.skn", mMeshSkeletonName: "beam.skl" },
          __type: "VfxPrimitiveMesh",
        },
      },
    ],
  });
  const place = placeAt(identity());
  const run = startEffect(effect, place, { effectOf: () => undefined, jointOf: () => undefined });
  advance(run, 0.1, place);

  const { gl, drawn } = createCard();
  const assets: Assets = { image: () => PICTURE, mesh: () => undefined, skinned: () => OWN };
  const view = { viewProjection: identity(), right: [1, 0, 0], up: [0, 1, 0], eye: [0, 0, -100] };
  const painter = createPainter(gl);
  painter.drawAir({ runs: [run], assets, view, wearer: undefined });
  assert.deepEqual(drawn, [["picture", "pose"]]);
});

test("a mask compares with the number of its name, and a blank shape leaves the colours alone", () => {
  const named = { StencilReferenceId: "{0d0be728}", stencilMode: 2 };
  const flat = { isSingleParticle: true, texture: "glow.tex" };
  const effect = readEffect({
    complexEmitterDefinitionData: [
      { ...flat, ...named, pass: 1 },
      { ...flat, WriteAlphaOnly: 1, pass: 2 },
    ],
  });
  const calls: unknown[][] = [];
  const note =
    (name: string) =>
    (...given: unknown[]) =>
      calls.push([name, ...given]);
  const known: Record<string, unknown> = {
    clearStencil: note("clear"),
    stencilFunc: note("test"),
    colorMask: note("colors"),
    getProgramParameter: () => true,
    getShaderParameter: () => true,
    EQUAL: "equal",
  };
  const gl = new Proxy(known, { get: (card, name: string) => card[name] ?? (() => ({})) });

  const place = placeAt(identity());
  const context = { effectOf: () => undefined, jointOf: () => undefined };
  const run = startEffect(effect, place, context);
  advance(run, 0.1, place);
  const assets: Assets = {
    image: () => PICTURE,
    mesh: () => undefined,
    skinned: () => undefined,
  };
  const [right, up, eye] = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 100],
  ];
  const view = { viewProjection: identity(), right, up, eye };
  const painter = createPainter(gl as unknown as WebGL2RenderingContext);
  const scene = { runs: [run], assets, view, wearer: undefined, written: 0x0d0be728 };
  painter.drawGround(scene);
  painter.drawAir(scene);

  assert.deepEqual(calls, [
    ["clear", 63],
    ["test", "equal", 63, 63],
    ["colors", true, true, true, true],
    ["colors", false, false, false, false],
    ["colors", true, true, true, true],
  ]);
});
