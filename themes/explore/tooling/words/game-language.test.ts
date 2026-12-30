// A language that a game gets later (src/lib/game-language.ts).
import assert from "node:assert/strict";
import { mock, test } from "node:test";

const stored = new Map<string, string>();
const CD = {
  lang: "it",
  getStored: (key: string) => stored.get(key) ?? null,
  setStored: (key: string, value: string) => stored.set(key, value),
};
Object.assign(globalThis, { window: { CD } });
const { localeIn } = await import("../../src/lib/game-language.ts");

const KNOWN = /^(?:de_de|fr_fr)$/;
const asked: string[] = [];
let files = ["en_us.json", "de_de.json"];
globalThis.fetch = (async (url: string) => {
  asked.push(url);
  return new Response(JSON.stringify(files.map((name) => ({ name, type: "file" }))));
}) as typeof fetch;

/** until the folder was looked up */
async function wait(clock: typeof mock.timers) {
  clock.tick(10_000);
  for (let turn = 0; turn < 10; turn++) {
    await Promise.resolve();
  }
  await new Promise((resolve) => setImmediate(resolve));
}

test("a language that is known, or that Riot has not, needs no question", () => {
  CD.lang = "de";
  assert.equal(localeIn("lor", KNOWN), "de_de");
  CD.lang = "nl";
  assert.equal(localeIn("lor", KNOWN), "en_us");
  assert.equal(stored.size, 0);
});

test("any other one is looked up once a day, and used as soon as the game has it", async () => {
  mock.timers.enable({ apis: ["setTimeout", "Date"], now: Date.parse("2027-01-01") });
  CD.lang = "it";
  assert.equal(localeIn("2xko", KNOWN), "en_us");
  assert.equal(localeIn("2xko", KNOWN), "en_us");
  assert.deepEqual(asked, []);
  await wait(mock.timers);
  assert.deepEqual(asked, ["/json/2xko/latest/cdragon/names/"]);
  assert.equal(localeIn("2xko", KNOWN), "en_us");

  files = [...files, "it_it.json"];
  mock.timers.setTime(Date.parse("2027-01-02"));
  assert.equal(localeIn("2xko", KNOWN), "en_us");
  await wait(mock.timers);
  assert.equal(asked.length, 2);
  assert.equal(localeIn("2xko", KNOWN), "it_it");
  mock.timers.reset();
});
