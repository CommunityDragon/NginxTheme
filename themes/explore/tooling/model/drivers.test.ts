// The game's conditions and amounts (src/extensions/model/state/drivers.ts). The numbers are made up.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AT_REST,
  always,
  amountOf,
  conditionOf,
  isTimed,
  never,
  type Situation,
} from "../../src/extensions/model/state/drivers.ts";

const buff = { __type: "HasBuffDynamicMaterialBoolDriver", mScriptName: "ShyvanaW" };
const playing = (name: string) => ({
  __type: "IsAnimationPlayingDynamicMaterialBoolDriver",
  mAnimationNames: [name],
});
const not = (mDriver: unknown) => ({ __type: "NotMaterialDriver", mDriver });
const float = (mValue: number) => ({ __type: "FloatLiteralMaterialDriver", mValue });
const row = (...value: number[]) => ({ __type: "Float4LiteralMaterialDriver", value });
const clock = { __type: "TimeMaterialDriver" };

const at = (driver: unknown, now: Partial<Situation> = {}) =>
  amountOf(driver)({ ...AT_REST, duration: 4, ...now });

test("a condition that never changes is known as one", () => {
  const every = (...mDrivers: unknown[]) => ({ __type: "AllTrueMaterialDriver", mDrivers });
  const either = (...mDrivers: unknown[]) => ({ __type: "OneTrueMaterialDriver", mDrivers });
  assert.equal(conditionOf(buff), never);
  assert.equal(conditionOf(not(buff)), always);
  assert.equal(conditionOf(every(playing("Recall"), buff)), never);
  assert.equal(conditionOf(either(buff, buff)), never);
  assert.equal(conditionOf({ __type: "HasGearDynamicMaterialBoolDriver" }), always);
  assert.equal(conditionOf({ __type: "HasGearDynamicMaterialBoolDriver", mGearIndex: 2 }), never);
});

test("the first choice whose condition holds, or the one without any", () => {
  const choice = {
    __type: "SwitchMaterialDriver",
    mElements: [
      { mCondition: buff, mValue: float(9) },
      { mCondition: playing("Recall"), mValue: row(1, 2, 3, 4) },
    ],
    mDefaultValue: float(5),
  };
  assert.deepEqual(at(choice, { clip: "Idle1" }), [5]);
  assert.deepEqual(at(choice, { clip: "Recall" }), [1, 2, 3, 4]);
});

test("a value moves over when its animation starts, not when it was so before", () => {
  const glow = (mBoolDriver: unknown) => ({
    __type: "LerpMaterialDriver",
    mBoolDriver,
    mOnValue: 3,
    mOffValue: 1,
    mTurnOnTimeSec: 2,
    mTurnOffTimeSec: 0,
  });
  assert.deepEqual(at(glow(buff)), [1]);
  assert.deepEqual(at(glow(playing("Dance")), { clip: "Dance", time: 1 }), [2]);
  assert.deepEqual(at(glow(playing("Dance")), { clip: "Dance", time: 3 }), [3]);
  assert.deepEqual(at(glow(not(playing("Dance"))), { clip: "Idle1", time: 0 }), [3]);
  assert.deepEqual(at(glow(not(playing("Dance"))), { clip: "Dance", time: 0.1 }), [1]);
});

test("colours along the clock", () => {
  const colors = { times: [0, 1], values: [row(0, 0, 0, 1).value, row(1, 0.5, 0, 1).value] };
  const wave = { __type: "SineMaterialDriver", mDriver: clock, mScale: 0.5, mBias: 0.5 };
  const pulse = { __type: "ColorGraphMaterialDriver", driver: wave, colors };
  assert.equal(isTimed(pulse), true);
  assert.equal(isTimed(float(1)), false);
  assert.deepEqual(at(pulse), [0.5, 0.25, 0, 1]);
  assert.deepEqual(at(pulse, { clock: Math.PI / 2 }), [1, 0.5, 0, 1]);
  assert.deepEqual(at({ ...clock, LoopDuration: 4 }, { clock: 5 }), [0.25]);
  assert.deepEqual(at({ ...clock, LoopDuration: 4, LoopTimeAsFraction: false }, { clock: 5 }), [1]);
});

test("what the viewer cannot know is not a number, whatever is made of it", () => {
  const near = { __type: "DistanceToPlayerMaterialFloatDriver" };
  const made = {
    __type: "FloatGraphMaterialDriver",
    driver: { __type: "RemapFloatMaterialDriver", mDriver: near },
    graph: { times: [0, 1], values: [1, 2] },
  };
  assert.deepEqual(at(made), [Number.NaN]);
});
