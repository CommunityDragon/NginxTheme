// What a skin needs of the files with the effects of all skins.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  collectDefinitions,
  loadSkinFile,
  namesWanted,
} from "../../src/lib/character/definitions.ts";
import { classOf, textsOf } from "../../src/lib/character/entries.ts";
import { HttpError } from "../../src/lib/http-error.ts";
import type { Downloads } from "../../src/lib/scene/downloads.ts";

const FOLDER = "/data/characters/ahri/";
const effect = (...children: string[]) => ({
  emitters: children.map((name) => ({ child: { effectKey: name } })),
  __type: "VfxSystemDefinitionData",
});

/** files that arrive in small pieces, and how often each was asked for */
function filesOf(files: Record<string, unknown>) {
  const asked: string[] = [];
  const downloads = {
    async *pieces(url: string) {
      asked.push(url);
      if (!(url in files)) {
        throw new HttpError(url, 404);
      }
      const bytes = new TextEncoder().encode(JSON.stringify(files[url]));
      for (let i = 0; i < bytes.length; i += 50) {
        yield bytes.subarray(i, i + 50);
      }
    },
  } as unknown as Downloads;
  return { downloads, asked };
}

test("a skin's own effects stay text, and the rest of its file is read", async () => {
  const own = effect();
  const url = `${FOLDER}skins/skin0.bin.json`;
  const { downloads } = filesOf({ [url]: { __linked: ["a"], Own: own, Skin: { scale: 2 } } });
  const { bin, effects } = await loadSkinFile(url, downloads);
  assert.deepEqual(bin, { __linked: ["a"], Skin: { scale: 2 } });
  assert.deepEqual([...effects], [["Own", JSON.stringify(own)]]);
});

test("only what a skin names comes from the shared file, and what that is made of", async () => {
  const shared = `${FOLDER}ahri_multi.bin.json`;
  const { downloads, asked } = filesOf({
    // the inner one comes first: it is wanted only once the outer one is known
    [shared]: { Inner: effect(), Outer: effect("Inner"), Other: effect("Else"), Else: effect() },
    [`${FOLDER}ahri.bin.json`]: { Glow: { __type: "StaticMaterialDef" }, Spell: {} },
  });
  const skin = { bin: { Skin: { q: "Outer", material: "Glow", w: "Nowhere" } } };
  const found = await collectDefinitions(FOLDER, namesWanted(skin), downloads);
  assert.deepEqual([...found.keys()].sort(), ["Glow", "Inner", "Outer"]);
  assert.equal(asked.filter((url) => url === shared).length, 2);
});

test("a patch without the shared files has no definitions", async () => {
  const { downloads } = filesOf({});
  assert.equal((await collectDefinitions(FOLDER, ["Outer"], downloads)).size, 0);
});

test("the text of an entry is as it is in the file, whatever is in it", async () => {
  const value = { text: 'a "quote" and a }', deep: { more: [{ x: 1 }] }, __type: "Kind" };
  for (const text of [
    JSON.stringify({ 'an "odd" name': value }),
    JSON.stringify({ 'an "odd" name': value }, null, 2),
  ]) {
    const chunks = (async function* () {
      yield new TextEncoder().encode(text);
    })();
    for await (const [name, entry] of textsOf(chunks, () => true)) {
      assert.equal(name, 'an "odd" name');
      assert.deepEqual(JSON.parse(entry), value);
      assert.equal(classOf(entry), "Kind");
    }
  }
});
