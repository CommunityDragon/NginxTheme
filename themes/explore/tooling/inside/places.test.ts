// The patches the palette offers and the parts the search inside files lists.
import assert from "node:assert/strict";
import { test } from "node:test";
import chinese from "../../src/extensions/inside/i18n/zh-CN.json" with { type: "json" };
import { insideUrl } from "../../src/lib/inside-url.ts";
import { forgetful } from "../no-lookups.ts";

const site = { lang: "en", disabledExtensions: { inside: false }, ...forgetful };
Object.assign(globalThis, { window: { CD: site } });

const { channelsOf, examplesOf, placesOf } = await import(
  "../../src/extensions/inside/state/places.ts"
);

test("only League and Teamfight Tactics can search the PBE", () => {
  for (const game of ["lol", "tft"]) {
    assert.deepEqual(channelsOf(game), ["latest", "pbe"]);
    assert.equal(insideUrl(`${game}/pbe`), `/${game}/pbe/?view=inside`);
  }

  for (const game of ["val", "2xko", "lor"]) {
    assert.deepEqual(channelsOf(game), ["latest"]);
    assert.equal(insideUrl(`${game}/pbe`), "");
    assert.equal(insideUrl(`${game}/latest`, " A&B "), `/${game}/latest/?view=inside&q=A%26B`);
  }
});

test("the palette skips older patches and respects the visitor's switch", () => {
  assert.equal(insideUrl("2xko/1.3.3"), "");
  site.disabledExtensions.inside = true;
  assert.equal(insideUrl("val/latest"), "");
  site.disabledExtensions.inside = false;
});

test("VALORANT uses a hyphen in the game and an underscore in the agent and skin files", () => {
  site.lang = "de";
  assert.deepEqual(placesOf("val"), {
    all: "",
    agents: "cdragon/agents/de_de",
    skins: "cdragon/skins/de_de",
    text: "content/localization/game/de-de",
    settings: ".ini",
  });
});

test("2XKO has Simplified Chinese files, and only Traditional game text", () => {
  site.lang = "zh-CN";
  assert.deepEqual(placesOf("2xko"), {
    all: "",
    fighters: "cdragon/fighters/zh_cn",
    skins: "cdragon/skins/zh_cn",
    text: "lion/content/localization/game/zh-",
    settings: ".ini",
  });
  assert.equal(placesOf("val").text, "content/localization/game/zh-cn");
});

test("Runeterra has Simplified Chinese for cards, adventures and game text", () => {
  site.lang = "zh-CN";
  assert.deepEqual(placesOf("lor"), {
    all: "",
    cards: "cdragon/cards/zh_cn",
    adventures: "cdragon/adventures/zh_cn",
    text: "gameplaydata/localizedtext_zh_cn",
    objects: "assets/",
  });
});

test("Dutch visitors search the English files of each game", () => {
  site.lang = "nl";
  assert.equal(placesOf("lol").client, "rcp-be-lol-game-data/global/default/");
  assert.equal(placesOf("tft").text, "cdragon/tft/en_us");
  assert.equal(placesOf("val").agents, "cdragon/agents/en_us");
  assert.equal(placesOf("2xko").text, "lion/content/localization/game/en-us");
  assert.equal(placesOf("lor").adventures, "cdragon/adventures/en_us");
});

test("the first example is a name in the language of the game's files", () => {
  site.lang = "zh-CN";
  const translate = (key: string) => chinese[key as keyof typeof chinese].toString();
  assert.equal(examplesOf("val", translate)[0], "震慑绊线");
  assert.equal(examplesOf("2xko", translate)[0], "魅火焚心");
  assert.equal(examplesOf("lor", translate)[0], "罪恶快感");
});
