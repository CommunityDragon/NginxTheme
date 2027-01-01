// The tables of the zips of pictures: every zip once, and the sizes the menu asks for (lib/picture-zips).
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { signal } from "@preact/signals";
import {
  createZipSizes,
  type PictureGroup,
  picturesOfList,
  pictureZip,
  shownPictures,
  sizeKey,
} from "../../src/lib/picture-zips.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** answers with a size for each zip that is named, 404 for all others, and notes the addresses */
function answerWith(sizes: Record<string, number>) {
  const asked: string[] = [];
  globalThis.fetch = (async (url: string) => {
    asked.push(url);
    const zip = /pictures\/([\w-]+)\.json/.exec(url)?.[1] ?? "";
    return zip in sizes
      ? new Response(JSON.stringify({ bytes: sizes[zip] }))
      : new Response("{}", { status: zip === "busy" ? 429 : 404 });
  }) as typeof fetch;
  return asked;
}

test("a zip's address has the version and the language of the names", () => {
  assert.equal(
    pictureZip("/lol/16.24/", "item-icons", "de_de"),
    "/zip/lol/16.24/pictures/item-icons.zip?lang=de_de",
  );
  assert.equal(
    pictureZip("/lol/latest/", "splashes", "en_us", "103001,103002"),
    "/zip/lol/latest/pictures/splashes.zip?lang=en_us&ids=103001,103002",
  );
});

test("a narrowed list has the zips of its kind, as long as an address can name all", () => {
  const groups = [{ title: "Skins", kind: "skins", zips: { splashes: "splashes" } as const }];
  assert.deepEqual(shownPictures(groups, "skins", [{ id: "103001" }, { id: "103002" }]), {
    zips: { splashes: "splashes" },
    ids: "103001,103002",
    count: 2,
  });
  assert.equal(shownPictures(groups, "lines", [{ id: "1" }]), undefined);
  assert.equal(shownPictures(groups, "skins", []), undefined);
  const all = Array.from({ length: 2000 }, (_, id) => ({ id: String(id) }));
  assert.equal(shownPictures(groups, "skins", all), undefined);
});

test("a list that found a thing of another kind has the zips of that kind", () => {
  const groups: PictureGroup[] = [
    { title: "Skins", kind: "skins", zips: { splashes: "splashes" } },
    { title: "Cards", kind: "cards", zips: { wide: "wide" } },
  ];
  const state = {
    shown: signal(undefined),
    isFiltered: signal(true),
    found: signal([{ kind: "cards", thing: { id: "7" } }]),
  };
  assert.deepEqual(picturesOfList(groups, state), { zips: { wide: "wide" }, ids: "7", count: 1 });
  state.isFiltered.value = false;
  assert.equal(picturesOfList(groups, state), undefined);
});

test("sizes are asked for once, one after the other; what the version lacks is 0", async () => {
  const asked = answerWith({ emotes: 5, wards: 7 });
  const files = createZipSizes("/lol/latest/");
  await files.load(["emotes", "banners", "busy", "wards"]);
  await files.load(["emotes"]);
  await files.load(["emotes"], "1,2");
  assert.deepEqual(files.sizes.value, {
    [sizeKey("emotes")]: 5,
    [sizeKey("banners")]: 0,
    [sizeKey("wards")]: 7,
    [sizeKey("emotes", "1,2")]: 5,
  });
  assert.equal(asked.length, 5);
  assert.equal(asked[0], "/zip/lol/latest/pictures/emotes.json?only=size");
  assert.equal(asked[4], "/zip/lol/latest/pictures/emotes.json?only=size&ids=1,2");
});
