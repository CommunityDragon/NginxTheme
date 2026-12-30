// How much of a map a device gets, and what a tab remembers when a map was too much for it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createKeeper, WEIGHTS } from "../../src/extensions/map/state/world/weight.ts";

const [COMPUTER, PHONE, LIGHT] = WEIGHTS;

function createStore() {
  const kept = new Map<string, string>();
  return {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  };
}

test("a phone gets less than a computer", () => {
  assert.equal(createKeeper(createStore(), false).weight(), COMPUTER);
  assert.equal(createKeeper(createStore(), true).weight(), PHONE);
  assert.equal(createKeeper(undefined, true).weight(), PHONE);
});

test("a page that was left gets the same map again", () => {
  const store = createStore();
  const page = createKeeper(store, true);
  page.begin();
  page.rest();
  assert.equal(createKeeper(store, true).weight(), PHONE);
});

test("a page that was closed with a map on it gets a lighter one, and then none by itself", () => {
  const store = createStore();
  createKeeper(store, true).begin();
  const second = createKeeper(store, true);
  assert.equal(second.weight(), LIGHT);
  assert.equal(second.isTooMuch(), false);
  second.begin();

  const third = createKeeper(store, true);
  assert.equal(third.isTooMuch(), true);
  assert.equal(third.weight(), LIGHT);
  // the visitor came back to the page later
  const fourth = createKeeper(store, true);
  assert.equal(fourth.isTooMuch(), false);
  assert.equal(fourth.weight(), LIGHT);
});

test("a map that the card could not take comes back lighter", () => {
  const page = createKeeper(createStore(), false);
  page.lighten();
  assert.equal(page.weight(), PHONE);
  page.lighten();
  assert.equal(page.weight(), LIGHT);
  assert.equal(page.isTooMuch(), false);
  page.lighten();
  assert.equal(page.isTooMuch(), true);
});
