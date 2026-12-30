// The lists of a game's things and everything about one of them (src/lib/file-library.ts, src/lib/one-thing.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

Object.assign(globalThis, { window: { CD: { lang: "de", edition: "global" } } });

const { createFileLibrary, fileOf } = await import("../../src/lib/file-library.ts");

interface Skin {
  id: string;
  name: string;
  story?: string;
}

interface Lists {
  skins: Skin[];
  themes: { id: string; name: string }[];
}

const LINKS = "https://cdn.communitydragon.org/val/latest";
const WHOLE = fileOf("val/latest", "skins", "de_de");
const LIGHT = fileOf("val/latest", "light-lists/skins", "de_de");
const THEMES = fileOf("val/latest", "themes", "de_de");
const STORY = `${LINKS}/skin/ares/data?lang=de_de`;

const words = [{ kind: "rarity", id: "rare", name: "Selten" }];
const ares = { id: "Ares", name: "Ares", story: "Es war einmal" };
const odin = { id: "odin", name: "Odin", story: "Später" };
const whole = { version: "13.1", words, skins: [ares, odin] };
const light = { ...whole, light: true, skins: whole.skins.map(({ id, name }) => ({ id, name })) };

/** a library of a site that has these files, and what it was asked for */
function openLibrary(files: Record<string, object>, keysOf?: (skin: Skin) => string[]) {
  const asked: string[] = [];
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    const file = files[String(url)];
    return new Response(JSON.stringify(file ?? {}), { status: file ? 200 : 404 });
  };
  const { signal } = new AbortController();
  const library = createFileLibrary<Lists>("val/latest", ["skins", "themes"], "de_de", signal, {
    light: { skins: { word: "skin", keysOf } },
  });
  return { library, asked };
}

test("a light list stands at once, and the rest of a thing comes from the short links", async () => {
  const { library, asked } = openLibrary({ [LIGHT]: light, [STORY]: ares });
  await library.want("skins");
  assert.deepEqual(library.byId.skins.value.get("ares"), { id: "Ares", name: "Ares" });
  assert.equal(library.whole("skins", "Ares"), undefined);

  const rest = library.restOf("skins", "Ares");
  assert.deepEqual(rest, ["skins/ares"]);
  await Promise.all(rest.map(library.want));
  assert.deepEqual(library.whole("skins", "Ares"), ares);
  assert.deepEqual(library.restOf("skins", "Ares"), []);
  assert.equal(library.whole("skins", "odin"), undefined);
  assert.deepEqual(asked, [LIGHT, STORY]);
});

test("a kind without a light list is read as it is, and has nothing to add", async () => {
  const { library, asked } = openLibrary({ [THEMES]: { themes: [{ id: "neon", name: "Neon" }] } });
  await library.want("themes");
  assert.deepEqual(library.restOf("themes", "neon"), []);
  assert.equal(library.whole("themes", "Neon")?.name, "Neon");
  assert.deepEqual(asked, [THEMES]);
});

for (const [site, files, places] of [
  ["knows no light lists", { [WHOLE]: whole }, [LIGHT, WHOLE]],
  ["answers with the whole one", { [LIGHT]: whole }, [LIGHT]],
] as const) {
  test(`a site that ${site} gives everything with the list`, async () => {
    const { library, asked } = openLibrary(files);
    await library.want("skins");
    assert.deepEqual(library.restOf("skins", "ares"), []);
    assert.equal(library.whole("skins", "ares")?.story, ares.story);
    assert.deepEqual(asked, places);
  });
}

test("without the short links the whole list has the rest", async () => {
  const { library, asked } = openLibrary({ [LIGHT]: light, [WHOLE]: whole });
  await Promise.all([library.want("skins"), library.want("skins/ares")]);
  assert.equal(library.whole("skins", "ares")?.story, ares.story);
  // the next one has nothing to ask for
  assert.deepEqual(library.restOf("skins", "odin"), []);
  assert.deepEqual(new Set(asked), new Set([LIGHT, STORY, WHOLE]));
  assert.deepEqual(library.words.value, words);
});

test("what the version does not have is not looked for in the whole list", async () => {
  const { library, asked } = openLibrary({ [LIGHT]: light, [WHOLE]: whole });
  await library.want("skins/nobody");
  assert.equal(library.whole("skins", "nobody"), undefined);
  assert.ok(library.loaded.value.has("skins/nobody"));
  assert.ok(!asked.includes(WHOLE));
});

test("an answer about another thing is none", async () => {
  const { library } = openLibrary({ [LIGHT]: light, [WHOLE]: whole, [STORY]: odin });
  await library.want("skins/ares");
  assert.equal(library.whole("skins", "ares")?.story, ares.story);
});

test("a thing that the links know by several keys is asked for with each", async () => {
  const levels = [1, 2].map((level) => `${LINKS}/skin/ares_${level}/data?lang=de_de`);
  const files = Object.fromEntries(levels.map((level) => [level, ares]));
  const { library, asked } = openLibrary({ [LIGHT]: light, ...files }, () => ["ares_1", "ares_2"]);
  await library.want("skins/ares");
  assert.equal(library.whole("skins", "ares")?.story, ares.story);
  assert.deepEqual(asked, [LIGHT, ...levels]);
});

test("a language that the version does not have yet is read in English", async () => {
  const { library, asked } = openLibrary({ [fileOf("val/latest", "skins", "en_us")]: whole });
  await library.want("skins");
  assert.equal(library.lang.value, "en");
  assert.equal(library.versionName.value, "13.1");
  assert.equal(asked.length, 3);
});
