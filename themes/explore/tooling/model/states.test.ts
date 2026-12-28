// What a skin shows only while something is so (src/extensions/model/state/states.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Situation } from "../../src/extensions/model/state/drivers.ts";
import { nameHash } from "../../src/extensions/model/state/effects/names.ts";
import { isShownIn, readStates } from "../../src/extensions/model/state/states.ts";

const effect = (effectKey: string) => ({ effectKey, boneName: "Hand" });
const buff = (Spell: string) => ({ __type: "HasBuffDynamicMaterialBoolDriver", Spell });
const playing = (...mAnimationNames: string[]) => ({
  __type: "IsAnimationPlayingDynamicMaterialBoolDriver",
  mAnimationNames,
});
const not = (mDriver: unknown) => ({ __type: "NotMaterialDriver", mDriver });
const both = (...mDrivers: unknown[]) => ({ __type: "AllTrueMaterialDriver", mDrivers });
const either = (...mDrivers: unknown[]) => ({ __type: "OneTrueMaterialDriver", mDrivers });

const standing: Situation = { clip: "Idle1", time: 1, duration: 2, clock: 1, isShown: () => false };

/** whether a condition holds */
function holds(OwnerCondition: unknown, now: Partial<Situation> = {}) {
  const [state] = readStates(
    { Skin: { PersistentEffectConditions: [{ OwnerCondition }] } },
    "ahri",
  );
  return state.holds({ ...standing, ...now });
}

test("the effects a skin always has, and the ones of a state", () => {
  const skin = {
    idleParticlesEffects: [effect("Glow")],
    PersistentEffectConditions: [
      { OwnerCondition: buff("Characters/Ahri/AhriIdleOrb"), PersistentVfxs: [effect("Orb")] },
      { OwnerCondition: buff("Characters/Ahri/AhriW"), PersistentVfxs: [effect("Fire")] },
      { PersistentVfxs: [effect("Dust"), { ...effect("Vignette"), AttachToCamera: true }] },
    ],
  };
  const keys = readStates({ Skin: skin }, "ahri")
    .filter((state) => state.holds(standing))
    .flatMap(({ effects }) => effects)
    .map(({ key }) => key);
  assert.deepEqual(keys, ["Glow", "Orb", "Dust"]);
});

test("a state that ends with an animation", () => {
  const isAtRest = both(not(buff("AhriR")), not(playing("Recall", "{44fc6ec4}")));
  assert.equal(holds(isAtRest), true);
  assert.equal(holds(isAtRest, { clip: "recall" }), false);
  assert.equal(holds(isAtRest, { clip: "{44fc6ec4}" }), false);
  assert.equal(holds(either(buff("AhriR"), playing("Idle1"))), true);
});

test("a state that starts late in an animation", () => {
  const late = { __type: "DelayedBoolMaterialDriver", mBoolDriver: playing("Recall"), mDelayOn: 3 };
  assert.equal(holds(late, { clip: "Recall", time: 2 }), false);
  assert.equal(holds(late, { clip: "Recall", time: 4 }), true);

  const past = {
    __type: "FloatComparisonMaterialDriver",
    mOperator: 1,
    mValueA: {
      __type: "FloatGraphMaterialDriver",
      driver: { __type: "AnimationFractionDynamicMaterialFloatDriver", mAnimationName: "Recall" },
      graph: { times: [0, 0.5, 1], values: [0, 0, 1] },
    },
    mValueB: { __type: "FloatLiteralMaterialDriver", mValue: 0.5 },
  };
  assert.equal(holds(past, { clip: "Recall", time: 1.4 }), false);
  assert.equal(holds(past, { clip: "Recall", time: 1.6 }), true);
  assert.equal(holds(past, { time: 1.6 }), false);
});

test("a part that comes with another one", () => {
  const skin = {
    PersistentEffectConditions: [
      {
        OwnerCondition: { __type: "SubmeshVisibilityBoolDriver", Submeshes: ["Blade"] },
        SubmeshesToShow: ["Blade_Glow"],
        SubmeshesToHide: ["Sheath"],
      },
    ],
  };
  const states = readStates({ Skin: skin }, "yone");
  const blade = nameHash("Blade");
  const partsAt = (isShown: Situation["isShown"]) => {
    const now = states.filter((state) => state.holds({ ...standing, isShown }));
    return [
      isShownIn(now, nameHash("Blade_Glow"), false),
      isShownIn(now, nameHash("Sheath"), true),
      isShownIn(now, nameHash("Body"), true),
    ];
  };
  assert.deepEqual(
    partsAt((part) => part === blade),
    [true, false, true],
  );
  assert.deepEqual(
    partsAt(() => false),
    [false, true, true],
  );
});

test("what the viewer cannot know does not hold", () => {
  assert.equal(holds({ __type: "IsInGrassDynamicMaterialBoolDriver" }), false);
  const near = {
    __type: "FloatComparisonMaterialDriver",
    mOperator: 4,
    mValueA: { __type: "DistanceToPlayerMaterialFloatDriver" },
    mValueB: { __type: "FloatLiteralMaterialDriver", mValue: 1 },
  };
  assert.equal(holds(near), false);
  assert.equal(holds({ __type: "{635d04b7}", championName: "Characters/Ahri" }), true);
  assert.equal(holds({ __type: "{635d04b7}", championName: "Characters/Neeko" }), false);
});
