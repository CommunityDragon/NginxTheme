// The effects of the 3D viewers (src/lib/effects): how their definitions are
// read, what their particles do, and how what they are made of is found. The numbers of the
// definitions here are made up.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readClips } from "../../src/lib/character/clips.ts";
import { isSeen, readEffect } from "../../src/lib/effects/definition.ts";
import {
  addParticles,
  beamEnds,
  createVertexList,
  lookOf,
  VERTEX_SIZE,
} from "../../src/lib/effects/geometry.ts";
import { byLabel, effectLabel } from "../../src/lib/effects/names.ts";
import { parseScb } from "../../src/lib/effects/scb.ts";
import { advance, isOver, startEffect } from "../../src/lib/effects/simulation.ts";
import { identity, type Place, placeAt, setMove } from "../../src/lib/effects/space.ts";
import { readCurve, sample, sampleRandom, sumUp } from "../../src/lib/effects/values.ts";
import { nameHash } from "../../src/lib/scene/name-hash.ts";
import { squareScb } from "./game-files.ts";

const NOTHING = { effectOf: () => undefined, jointOf: () => undefined };
const VIEW = { viewProjection: identity(), right: [1, 0, 0], up: [0, 1, 0], eye: [0, 0, -100] };

const at = (...position: number[]): Place => placeAt(setMove(identity(), position));
const value = (constantValue: unknown) => ({ constantValue });

/** an effect with one emitter, and that emitter's run after some seconds */
function run(emitter: object, seconds: number, place = at(0, 0, 0)) {
  const effect = readEffect({
    particleName: "Test",
    complexEmitterDefinitionData: [{ emitterName: "One", ...emitter }],
  });
  const started = startEffect(effect, place, NOTHING);
  advance(started, seconds, place);
  return { run: started, source: started.emitters[0] };
}

/** the corners a particle is drawn with: place, u and v */
function cornersOf(emitter: object, seconds: number, place?: Place) {
  const { run: started, source } = run(emitter, seconds, place);
  const list = createVertexList();
  addParticles(list, started, source, VIEW);
  return Array.from({ length: list.count }, (_, i) =>
    Array.from(
      list.values.subarray(i * VERTEX_SIZE, i * VERTEX_SIZE + 5),
      (x) => Math.round(x * 100) / 100 || 0,
    ),
  );
}

// ---- numbers ----

test("a curve is held at its ends, and random factors belong to the numbers", () => {
  const curve = readCurve(
    {
      dynamics: {
        __type: "VfxAnimatedVector2fVariableData",
        times: [0.2, 0.6],
        values: [
          [0, 10],
          [4, 10],
        ],
        probabilityTables: [{}, { keyTimes: [0, 1], keyValues: [1, 3] }],
      },
    },
    [0, 0],
  );
  assert.deepEqual(sample(curve, 0, []), [0, 10]);
  assert.deepEqual(sample(curve, 0.4, []).map(Math.round), [2, 10]);
  assert.deepEqual(sample(curve, 1, []), [4, 10]);
  assert.deepEqual(
    sampleRandom(curve, 1, () => 0.5),
    [4, 20],
  );
});

test("a rate is added up over a life, a constant one is not", () => {
  const times = { times: [0, 1], values: [0, 2] };
  const summed = sumUp(readCurve({ dynamics: { __type: "VariableData", ...times } }, [0]));
  assert.ok(Math.abs(sample(summed, 1, [])[0] - 1) < 1e-6);
  assert.deepEqual(sample(sumUp(readCurve(value(3), [0])), 1, []), [3]);
});

// ---- definitions ----

test("emitters the game never starts are left out", () => {
  const { emitters } = readEffect({
    complexEmitterDefinitionData: [
      { emitterName: "Empty", particleLinger: 13 },
      { emitterName: "Off", rate: value(5), disabled: true },
      { emitterName: "LowOnly", rate: value(5), importance: 4 },
      { emitterName: "Kept", rate: value(5) },
      { emitterName: "Flash", isSingleParticle: true },
    ],
  });
  assert.deepEqual(
    emitters.map(({ name }) => name),
    ["Kept", "Flash"],
  );
});

test("an emitter without a picture only carries others along", () => {
  const { emitters } = readEffect({
    complexEmitterDefinitionData: [
      { emitterName: "Holder", rate: value(5), childParticleSetDefinition: {} },
      { emitterName: "OwnMaterial", rate: value(5), customMaterial: { material: "A/B" } },
      { emitterName: "Glow", rate: value(5), texture: "ASSETS/Glow.tex" },
    ],
  });
  assert.deepEqual(emitters.map(isSeen), [false, false, true]);
});

test("an effect with a mesh of its own is not the model once more", () => {
  const worn = (mMesh: unknown) => ({
    rate: value(5),
    primitive: { __type: "VfxPrimitiveAttachedMesh", mMesh },
  });
  const { emitters } = readEffect({
    complexEmitterDefinitionData: [
      worn({ mSubmeshesToDraw: ["Shoulder"] }),
      worn({ mSimpleMeshName: "ASSETS/Turbine.scb" }),
    ],
  });
  assert.deepEqual(
    emitters.map(({ shape }) => shape),
    ["overlay", "mesh"],
  );
});

test("particles that face the camera always fade towards the floor", () => {
  const fades = readEffect({
    complexEmitterDefinitionData: [
      { rate: value(5) },
      { rate: value(5), softParticleParams: { beginIn: 2, deltaIn: 50 } },
      { rate: value(5), primitive: { __type: "VfxPrimitiveArbitraryQuad" } },
      { rate: value(5), isGroundLayer: true, softParticleParams: { deltaIn: 50 } },
    ],
  }).emitters.map(({ floorFade }) => [floorFade.begin, floorFade.length]);
  assert.deepEqual(fades, [
    [0, 20],
    [2, 50],
    [0, 0],
    [0, 0],
  ]);
});

test("field names may start with either letter case", () => {
  const [emitter] = readEffect({
    ComplexEmitterDefinitionData: [{ EmitterName: "Old", Rate: value(5), BlendMode: 4 }],
  }).emitters;
  assert.deepEqual([emitter.name, emitter.blend], ["Old", 4]);
});

// ---- particles ----

test("particles are born at their rate and die at their age", () => {
  const emitter = { rate: value(10), particleLifetime: value(0.5) };
  const { source } = run(emitter, 2);
  assert.ok(source.particles.length >= 4 && source.particles.length <= 6);
  assert.ok(source.particles.every(({ age }) => age < 0.5));
});

test("an effect of one burst is over when its last particle is gone", () => {
  const emitter = { isSingleParticle: true, rate: value(3), particleLifetime: value(0.5) };
  const { run: early, source } = run(emitter, 0.2);
  assert.equal(source.particles.length, 3);
  assert.equal(isOver(early), false);
  assert.equal(isOver(run(emitter, 1).run), true);
});

test("a particle with less than no time to live stays until its effect stops", () => {
  const emitter = { isSingleParticle: true, rate: value(1), particleLifetime: value(-1) };
  const { run: started, source } = run(emitter, 60);
  assert.equal(source.particles.length, 1);
  started.isStopping = true;
  advance(started, 0.1, at(0, 0, 0));
  assert.equal(isOver(started), true);
});

test("a particle flies on, one that is bound to the effect moves with it", () => {
  const flying = { isSingleParticle: true, rate: value(1), birthVelocity: value([0, 0, 100]) };
  const { source } = run(flying, 1);
  assert.ok(Math.abs(source.particles[0].world[14] - 100) < 5);

  const bound = run({ isSingleParticle: true, rate: value(1), bindWeight: value(1) }, 0.1);
  advance(bound.run, 1, at(50, 0, 0));
  assert.ok(Math.abs(bound.source.particles[0].world[12] - 50) < 1e-3);
});

test("the same seed gives the same particles", () => {
  const factor = { keyTimes: [0, 1], keyValues: [-1, 1] };
  const emitter = {
    rate: value(20),
    birthVelocity: {
      dynamics: {
        __type: "VfxAnimatedVector3fVariableData",
        times: [0],
        values: [[10, 10, 10]],
        probabilityTables: [factor, factor, factor],
      },
    },
  };
  const places = () => run(emitter, 1).source.particles.map(({ position }) => position);
  assert.deepEqual(places(), places());
  assert.notDeepEqual(places()[0], places()[1]);
});

test("smoke whose outline stays in place only moves inside it", () => {
  const smoke = {
    rate: value(1),
    birthUVOffset: value([0.3, 0.2]),
    birthUvScrollRate: value([1, 0]),
  };
  const [colours, outline] = [3, 5].map((from) => (emitter: object) => {
    const { run: started, source } = run(emitter, 0.5);
    const list = createVertexList();
    addParticles(list, started, source, VIEW);
    return [...list.values.subarray(from, from + 2)];
  });
  assert.deepEqual(outline({ ...smoke, uvMode: 2 }), outline({ rate: value(1) }));
  assert.notDeepEqual(colours({ ...smoke, uvMode: 2 }), outline({ ...smoke, uvMode: 2 }));
  assert.deepEqual(colours(smoke), outline(smoke));
});

test("a ribbon in a hurry has fewer pieces, and still begins and ends where it did", () => {
  const ribbon = {
    rate: value(60),
    particleLifetime: value(1),
    birthVelocity: value([0, 0, 100]),
    primitive: { __type: "VfxPrimitiveCameraTrail" },
  };
  const { run: started, source } = run(ribbon, 1);
  const cornersWith = (grain?: number) => {
    const list = createVertexList();
    addParticles(list, started, source, { ...VIEW, grain });
    return Array.from({ length: list.count }, (_, i) => [
      ...list.values.subarray(i * VERTEX_SIZE, i * VERTEX_SIZE + 3),
    ]);
  };
  const [all, few] = [cornersWith(), cornersWith(20)];
  assert.ok(few.length > 0 && few.length < all.length / 2, `${few.length} of ${all.length}`);
  assert.deepEqual([few[0], few.at(-1)], [all[0], all.at(-1)]);
});

// ---- beams ----

const BEAM = {
  isSingleParticle: true,
  rate: value(1),
  birthScale0: value([20, 0, 0]),
  primitive: {
    __type: "VfxPrimitiveBeam",
    mBeam: {
      mMode: 1,
      mBirthTilingSize: value([0, 100]),
      mLocalSpaceSourceOffset: [0, 5, 0],
    },
  },
};

test("a beam goes from the effect to its target, its texture upright along it", () => {
  const place = { ...at(0, 0, 0), target: [0, 5, 400] };
  const corners = cornersOf(BEAM, 0, place);
  const ends = corners.map(([x, y, z, , down]) => [Math.abs(x), y, z, down]);
  assert.deepEqual(ends[0], [10, 5, 0, 0]);
  assert.deepEqual(ends.at(-1), [10, 5, 400, 4]);
  assert.deepEqual(new Set(corners.map(([, , , across]) => across)), new Set([0, 1]));
});

test("a beam's texture scrolls lengthwise", () => {
  const place = { ...at(0, 0, 0), target: [0, 5, 400] };
  const scrolling = { ...BEAM, birthUvScrollRate: value([0.5, 0]) };
  const [still, moved] = [cornersOf(BEAM, 1, place)[0], cornersOf(scrolling, 1, place)[0]];
  assert.equal(moved[3], still[3]);
  assert.ok(Math.abs(moved[4] - still[4]) > 0.4);
});

test("a beam without a target goes ahead of the champion", () => {
  const [emitter] = readEffect({ complexEmitterDefinitionData: [BEAM] }).emitters;
  const [source, target] = beamEnds(emitter, at(1, 2, 3));
  assert.deepEqual(source, [1, 7, 3]);
  assert.ok(target[2] > 100);
});

// ---- files ----

test("a decal lies on the floor below its particle, weaker the higher that is", () => {
  const decal = {
    rate: value(1),
    blendMode: 1,
    particleLifetime: value(10),
    primitive: {
      __type: "VfxPrimitivePlanarProjection",
      mProjection: { mYRange: 10, mFading: 100, colorModulate: value([1, 1, 1, 0.8]) },
    },
  };
  assert.ok(cornersOf(decal, 0.5, at(30, 60, 0)).every(([, height]) => height === 0));

  const strengthAt = (height: number) => {
    const { run: started, source } = run(decal, 0.5, at(30, height, 0));
    const { color } = lookOf(started, source.emitter, source.particles[0]);
    return Math.round(color[3] * 100) / 100;
  };
  assert.deepEqual([5, 60, 200].map(strengthAt), [0.8, 0.4, 0]);
});

test("a .scb's triangles, with their colours and how deep the mesh is", () => {
  const mesh = parseScb(squareScb());
  assert.equal(mesh.vertexCount, 6);
  assert.deepEqual([...mesh.positions.slice(3, 6)], [0, 0, 6]);
  assert.deepEqual([...mesh.uvs], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]);
  assert.deepEqual([...mesh.colors.slice(4, 8)], [30, 20, 50, 255]);
  assert.deepEqual(mesh.depth, [-2, 6]);
  assert.equal(Math.abs(mesh.normals[0]), 1);
});

// ---- names ----

test("a name and its number are the same", () => {
  assert.equal(nameHash("Ahri_Orb"), nameHash("ahri_orb"));
  assert.equal(nameHash("{811c9dc5}"), nameHash(""));
});

test("effect names as words, the spells first", () => {
  const labels = ["Ahri_Base_Z_Glow", "Ahri_Base_BA_mis", "Ahri_Skin07_Q_tar", "Ahri_P_Heal"]
    .map((name) => effectLabel(name, "ahri"))
    .sort(byLabel);
  assert.deepEqual(labels, ["P heal", "Q hit", "Basic attack missile", "Glow"]);
});

test("a clip's effects, and when it hides the ones a skin always has", () => {
  const mEventDataMap = {
    Cast: {
      __type: "ParticleEventData",
      mStartFrame: 6,
      mEffectKey: "Q_cas",
      mIsLoop: false,
      mParticleEventDataPairList: [{ mBoneName: "L_Hand", mTargetBoneName: "R_Hand" }],
    },
    Show: { __type: "IdleParticlesVisibilityEventData", mStartFrame: 20, mShow: true },
    Hide: { __type: "IdleParticlesVisibilityEventData", mStartFrame: 2 },
  };
  const mAnimationResourceData = { mAnimationFilePath: "ASSETS/Characters/Ahri/Spell1.anm" };
  const Spell1 = { mAnimationResourceData, mEventDataMap };
  const [clip] = readClips({ Graph: { mClipDataMap: { Spell1 } } }, "ahri").clips;

  assert.deepEqual(clip.effects, [
    {
      from: 6,
      to: Number.POSITIVE_INFINITY,
      key: "Q_cas",
      places: [{ joint: "L_Hand", target: "R_Hand" }],
      scale: 1,
      isRepeated: false,
      isStopped: true,
      isLeft: false,
    },
  ]);
  assert.deepEqual(clip.idleSwitches, [
    { from: 2, isShown: false },
    { from: 20, isShown: true },
  ]);
});
