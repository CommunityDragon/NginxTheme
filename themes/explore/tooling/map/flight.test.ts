// The camera of a map (src/extensions/map/state/flight.ts) on a canvas that only listens.
import assert from "node:assert/strict";
import { test } from "node:test";

Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
const { createFlight } = await import("../../src/extensions/map/state/flight.ts");

const GROUND = { low: [0, 0], high: [1000, 1000], height: 0, far: 5000 };

/** a camera over a map, and how often it said that it came to rest */
function flightOver() {
  const canvas = Object.assign(new EventTarget(), {
    clientWidth: 800,
    clientHeight: 600,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }),
    setPointerCapture: () => {},
  });
  let rests = 0;
  const flight = createFlight(canvas as unknown as HTMLElement, {
    redraw: () => {},
    onRest: () => {
      rests += 1;
    },
    signal: new AbortController().signal,
  });
  flight.land(GROUND as Parameters<typeof flight.land>[0], undefined);
  const say = (name: string, facts: object) =>
    canvas.dispatchEvent(Object.assign(new Event(name, { cancelable: true }), facts));
  return { flight, say, rests: () => rests };
}

test("a map that lies still says so once, however it was moved", () => {
  const { flight, say, rests } = flightOver();
  flight.move(0.02);
  assert.equal(rests(), 0, "nobody has moved it yet");

  const hand = { pointerId: 1, buttons: 2 };
  say("pointerdown", { ...hand, clientX: 400, clientY: 300 });
  say("pointermove", { ...hand, clientX: 500, clientY: 300 });
  flight.move(0.02);
  assert.equal(rests(), 0, "the hand still holds it");

  say("pointerup", hand);
  flight.move(0.02);
  flight.move(0.02);
  assert.equal(rests(), 1);
  assert.ok(flight.stand(), "the address has a spot to write");

  say("keydown", { code: "KeyE", key: "e" });
  flight.move(0.1);
  say("keyup", { code: "KeyE" });
  flight.move(0.02);
  assert.equal(rests(), 2);
});
