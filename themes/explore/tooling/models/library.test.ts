// Where the models page has its list from, and what it knows about one model: the light list, the short links, and the
// whole list where one of those is not there.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import "../list-library.ts";
import type { ListedModel } from "../../src/extensions/models/state/files.ts";
import type { Game } from "../../src/extensions/models/state/games.ts";

Object.assign(window.CD, { edition: "global" });

const { createLibrary } = await import("../../src/extensions/models/state/library.ts");

const LIGHT = "/tft/latest/cdragon/light-lists/models.json";
const WHOLE = "/tft/latest/cdragon/models/models.json";
const LINK = "https://cdn.communitydragon.org/tft/latest/model/elise19/data";

const { fetch: browserFetch } = globalThis;
afterEach(() => {
  globalThis.fetch = browserFetch;
});

const animations = [{ name: "AS_EliseIdle", seconds: 2, role: "idle" }];
const elise: ListedModel = { key: "elise19", kind: "champion", mesh: "/SK_Elise", animations };
const twin: ListedModel = { ...elise, key: "elise19_augment" };
const whole = { models: [elise, twin] };
const light = {
  light: true,
  models: [
    { key: "elise19", kind: "champion", idle: "AS_EliseIdle" },
    { key: "elise19_augment", kind: "champion", look: "elise19", idle: "AS_EliseIdle" },
  ],
};

/** the library of a site that has these files, what the page got of the list, and what the site was asked for */
async function openLibrary(files: Record<string, object>) {
  const asked: string[] = [];
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    return new Response(JSON.stringify(files[url] ?? {}), { status: files[url] ? 200 : 404 });
  }) as typeof fetch;
  let listed: ListedModel[] = [];
  const game = {
    openNames: () => ({
      load: async () => (models: ListedModel[]) => {
        listed = models;
        return { units: [], headings: [] };
      },
    }),
  } as unknown as Game;
  const { signal } = new AbortController();
  const library = createLibrary(game, "tft/latest", { signal, t: (key) => key });
  await library.want("models");
  return { library, listed, asked, files };
}

const settled = () => new Promise((done) => setTimeout(done, 5));

test("the page stands with the light list, and the links say the rest about one model", async () => {
  const { library, listed, asked } = await openLibrary({ [LIGHT]: light, [LINK]: elise });
  assert.deepEqual(
    listed.map(({ key, look }) => [key, look]),
    [
      ["elise19", "elise19"],
      ["elise19_augment", "elise19"],
    ],
  );
  assert.equal(library.detailsOf(listed[0]), undefined);
  library.wantDetails(listed[0]);
  library.wantDetails(listed[0]);
  await settled();
  assert.deepEqual(library.detailsOf(listed[0]), { model: elise });
  assert.deepEqual(asked, [LIGHT, LINK]);
});

test("without the links the whole list has it, for every other model too", async () => {
  const { library, listed, asked } = await openLibrary({ [LIGHT]: light, [WHOLE]: whole });
  library.wantDetails(listed[0]);
  await settled();
  assert.deepEqual(library.detailsOf(listed[0]), { model: elise });
  library.wantDetails(listed[1]);
  await settled();
  assert.deepEqual(library.detailsOf(listed[1]), { model: twin });
  assert.deepEqual(asked, [LIGHT, LINK, WHOLE]);
});

test("what nobody can say is known too, and is asked for again", async () => {
  const { library, listed, files } = await openLibrary({ [LIGHT]: light });
  library.wantDetails(listed[0]);
  await settled();
  assert.deepEqual(library.detailsOf(listed[0]), { model: undefined });
  files[LINK] = elise;
  library.wantDetails(listed[0]);
  await settled();
  assert.deepEqual(library.detailsOf(listed[0]), { model: elise });
});

for (const [site, files, places] of [
  ["knows no light list", { [WHOLE]: whole }, [LIGHT, WHOLE]],
  ["answers with the whole one", { [LIGHT]: whole }, [LIGHT]],
] as const) {
  test(`a version that ${site} has everything at once`, async () => {
    const { library, listed, asked } = await openLibrary(files);
    library.wantDetails(listed[0]);
    assert.deepEqual(library.detailsOf(listed[0]), { model: elise });
    assert.deepEqual(asked, places);
  });
}

test("a version without models has an empty page", async () => {
  const { library, listed } = await openLibrary({});
  assert.deepEqual(listed, []);
  assert.equal(library.isEmpty.value, true);
});
