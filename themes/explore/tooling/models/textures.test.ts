// The folder with the pictures that a model wears: found by what the model itself says, for a new one too.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  findTextures,
  folderOfMost,
  placesOf,
} from "../../src/extensions/models/state/textures.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** a site with just these folders */
function siteWith(...folders: string[]) {
  const asked: string[] = [];
  globalThis.fetch = async (address) => {
    asked.push(String(address));
    return new Response(null, { status: folders.includes(String(address)) ? 200 : 404 });
  };
  return asked;
}

const { signal } = new AbortController();

test("the folder of most pictures, as deep as it goes", () => {
  const own = "/Game/Characters/Zenith/S0/3P";
  const pictures = [`${own}/Materials/Body_DF`, `${own}/Materials/Head_DF`, "/Game/Shared/Eye_DF"];
  assert.equal(folderOfMost(pictures), "/game/characters/zenith/s0/3p/materials");
  // in two folders, half of them in each
  assert.equal(folderOfMost([`${own}/A/One`, `${own}/B/Two`]), "/game/characters/zenith/s0/3p");
  assert.equal(folderOfMost(["/Game/A/One", "/Engine/B/Two"]), undefined);
  assert.equal(folderOfMost([]), undefined);
});

test("a folder of the game is where the makers' name for it says", () => {
  assert.deepEqual(placesOf("/game/characters/zenith", "maker"), [
    "maker/content/characters/zenith/",
  ]);
  assert.deepEqual(placesOf("/zenith_pack/art", "maker"), [
    "maker/plugins/gamefeatures/zenith_pack/content/art/",
  ]);
  assert.deepEqual(placesOf("/champ_zenith_gold/art", "maker"), [
    "maker/plugins/gamefeatures/champions/zenith/champ_zenith_gold/content/art/",
    "maker/plugins/gamefeatures/champ_zenith_gold/content/art/",
  ]);
  assert.deepEqual(placesOf("assets/pets/zenith", undefined), ["assets/pets/zenith/"]);
});

test("only a folder that the version has is linked", async () => {
  const pictures = ["/Champ_Zenith_Gold/Art/Body"];
  const [owned, plain] = placesOf("/champ_zenith_gold/art", "maker").map(
    (place) => `/2xko/latest/${place}`,
  );
  const wanted = { pictures, project: "maker" };

  const asked = siteWith(plain);
  assert.equal(await findTextures("2xko/latest", wanted, signal), plain);
  assert.deepEqual(asked, [owned, plain]);
  siteWith();
  assert.equal(await findTextures("2xko/latest", wanted, signal), undefined);
});

test("a model that says nothing of its pictures asks for nothing", async () => {
  const asked = siteWith();
  assert.equal(
    await findTextures("val/latest", { pictures: [], project: "maker" }, signal),
    undefined,
  );
  assert.deepEqual(asked, []);
});
