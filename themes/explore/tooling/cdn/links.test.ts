// The links as the service lists them, which of them a thing has, and how they are written.
import assert from "node:assert/strict";
import { test } from "node:test";
import { linkNames, slugOf } from "../../src/extensions/cdn/state/link-names.ts";
import { type SnippetFacts, snippetsOf, urlOf } from "../../src/extensions/cdn/state/link-text.ts";
import { fileNameOf } from "../../src/extensions/cdn/state/save-link.ts";
import {
  linksOf,
  listLinkOf,
  thingsInLinks,
} from "../../src/extensions/cdn/state/service-links.ts";
import { linksOfThing } from "../../src/extensions/cdn/state/thing-links.ts";
import "../list-library.ts";
import { AHRI, description, KAISA, thing } from "./fixture.ts";

const { LEAGUE } = await import("../../src/extensions/cdn/state/games/league.ts");
const { VALORANT } = await import("../../src/extensions/cdn/state/games/valorant.ts");

const LEAGUE_LINKS = linksOf(description, "");
const VALORANT_LINKS = linksOf(description, "val/");
const NEWEST = { host: "https://cdn.example.org", prefix: "", version: "latest" };

const JETT = {
  portraits: { full: "game/jett/full.png", icon: null },
  role: { name: "Duelist", icon: "game/roles/duelist.png" },
  abilities: [
    { slot: "Q", name: "Updraft", picture: "game/jett/q.png" },
    { slot: "C", name: "Cloudburst", picture: "" },
  ],
};

const jettLinks = (data: Record<string, unknown> | undefined, hasModels = true) =>
  linksOfThing(VALORANT_LINKS, {
    kind: "agent",
    facts: VALORANT.kinds.agent,
    data,
    variant: "",
    hasModels,
  });

test("each game has its own links, without those that only stay for old addresses", () => {
  assert.deepEqual(
    LEAGUE_LINKS.map(({ pattern }) => pattern),
    [
      "champion/{champion}/square",
      "champion/{champion}/splash-art",
      "champion/{champion}/splash-art/skin/{skinId}",
      "champion/{champion}/model",
      "champion/{champion}/data",
      "champions",
      "item/{itemId}",
      "objective/{objective}",
    ],
  );
  assert.ok(VALORANT_LINKS.every(({ pattern }) => pattern.startsWith("agent")));
});

test("a link says what it is about, what it leads to and what changes in it", () => {
  const [square, splash, , model, data, all] = LEAGUE_LINKS;
  assert.deepEqual(
    [square.kind, square.rest, square.type, square.ending],
    ["champion", "square", "picture", "png"],
  );
  assert.equal(splash.ending, "jpg");
  assert.deepEqual([model.type, model.ending], ["model", "glb"]);
  assert.deepEqual(data.languages, ["en_us", "de_de"]);
  assert.deepEqual([all.kind, all.rest], ["", "champions"]);
  assert.deepEqual(
    square.parts.map(({ name }) => name),
    ["champion"],
  );
  assert.equal(VALORANT_LINKS[0].group, "Agents");
});

test("the list of a kind for programs is found by its name", () => {
  assert.equal(listLinkOf(LEAGUE_LINKS, "champion")?.pattern, "champions");
  assert.equal(listLinkOf(LEAGUE_LINKS, "item"), undefined);
});

test("a thing has the links that its data has a file for", () => {
  const links = jettLinks(JETT);
  assert.deepEqual(
    links.map(({ key }) => key),
    ["portrait", "role-icon", "ability-icon/q", "new-thing"],
  );
  const [portrait, role, updraft, unknown] = links;
  assert.equal(portrait.file, "game/jett/full.png");
  assert.equal(role.about, "Duelist");
  assert.deepEqual([updraft.about, updraft.values], ["Updraft", { ability: "q" }]);
  assert.deepEqual([portrait.isAsked, unknown.isAsked], [false, true]);
});

test("the colours of a skin are counted from 0, the skin as it is", () => {
  const swatch = { kind: "skin", rest: "colour/{colour}/swatch" };
  const [jett] = VALORANT_LINKS;
  const parts = ["skin", "colour"].map((name) => ({ ...jett.parts[0], name }));
  const links = linksOfThing([{ ...jett, ...swatch, parts }], {
    kind: "skin",
    facts: VALORANT.kinds.skin,
    data: { colours: [{ swatch: "a.png" }, { swatch: "b.png" }] },
    variant: "",
    hasModels: false,
  });
  assert.deepEqual(
    links.map(({ key, file }) => [key, file]),
    [
      ["colour/0/swatch", "a.png"],
      ["colour/1/swatch", "b.png"],
    ],
  );
});

test("without its data the service is asked about every link that has one shape", () => {
  const links = jettLinks(undefined);
  assert.deepEqual(
    links.map(({ key, isAsked }) => [key, isAsked]),
    [
      ["portrait", true],
      ["role-icon", true],
      ["new-thing", true],
    ],
  );
});

test("a skin has the links with its number, and the first one those without", () => {
  const data = {
    squarePortraitPath: "/lol-game-data/assets/v1/champion-icons/103.png",
    skins: [
      {
        id: 103000,
        name: "Ahri",
        isBase: true,
        uncenteredSplashPath: "/lol-game-data/assets/ASSETS/base.jpg",
      },
      {
        id: 103007,
        name: "Academy Ahri",
        uncenteredSplashPath: "/lol-game-data/assets/ASSETS/seven.jpg",
      },
    ],
  };
  const linksOfSkin = (variant: string) =>
    linksOfThing(LEAGUE_LINKS, {
      kind: "champion",
      facts: LEAGUE.kinds.champion,
      data,
      variant,
      hasModels: false,
    }).map(({ link, values }) => urlOf(NEWEST, link, { champion: "ahri", ...values }));

  assert.deepEqual(linksOfSkin(""), [
    "https://cdn.example.org/latest/champion/ahri/splash-art",
    "https://cdn.example.org/latest/champion/ahri/square",
    "https://cdn.example.org/latest/champion/ahri/data",
  ]);
  assert.ok(
    linksOfSkin("7").includes("https://cdn.example.org/latest/champion/ahri/splash-art/skin/7"),
  );
  assert.ok(!linksOfSkin("7").includes("https://cdn.example.org/latest/champion/ahri/splash-art"));
});

test("3D models show only in versions that have them", () => {
  const modelsOf = (hasModels: boolean) =>
    linksOfThing(LEAGUE_LINKS, {
      kind: "champion",
      facts: LEAGUE.kinds.champion,
      data: { skins: [] },
      variant: "",
      hasModels,
    }).filter(({ link }) => link.type === "model").length;
  assert.deepEqual([modelsOf(true), modelsOf(false)], [1, 0]);
});

test("a link has the name of the thing when no other has it, and else the id", () => {
  const things = [AHRI, KAISA, thing("1", "Twin"), thing("2", "Twin")];
  const namesOf = (index: number) =>
    linkNames(things[index], things, [], false).map(({ text }) => text);
  assert.deepEqual(namesOf(0), ["ahri", "103"]);
  assert.deepEqual(namesOf(1), ["kaisa", "145"]);
  assert.deepEqual(namesOf(2), ["1"]);
  assert.equal(slugOf("Rabadon's Deathcap"), "rabadons-deathcap");
});

test("where the docs show a number, the number comes first", () => {
  const hat = thing("3089", "Rabadon's Deathcap");
  const links = LEAGUE_LINKS.filter(({ kind }) => kind === "item");
  assert.deepEqual(
    linkNames(hat, [hat], links, false).map(({ form }) => form),
    ["id", "name"],
  );
});

test("the service in China takes the Chinese names too", () => {
  const phoenix = thing("phoenix", "不死鸟", { english: "Phoenix" });
  const textsOf = (isOwn: boolean) =>
    linkNames(phoenix, [phoenix], [], isOwn).map(({ text }) => text);
  assert.deepEqual(textsOf(true), ["phoenix", "不死鸟"]);
  assert.deepEqual(textsOf(false), ["phoenix"]);
});

test("a part without a value stays in the link as it is", () => {
  const start = { ...NEWEST, prefix: "val/", version: "{version}" };
  const link = VALORANT_LINKS.find(({ rest }) => rest === "portrait");
  assert.ok(link);
  assert.equal(
    urlOf(start, link, {}),
    "https://cdn.example.org/val/{version}/agent/{agent}/portrait",
  );
  assert.equal(
    urlOf(start, link, { agent: "jett" }, "de_de"),
    "https://cdn.example.org/val/{version}/agent/jett/portrait?lang=de_de",
  );
});

const PICTURE: SnippetFacts = {
  url: "https://cdn.example.org/latest/item/3089",
  // biome-ignore lint/suspicious/noTemplateCurlyInString: it stands in the lines for the program
  urlForAll: "https://cdn.example.org/latest/item/${id}",
  type: "picture",
  name: 'The "Hat"',
  list: {
    url: "https://cdn.example.org/latest/items",
    field: "",
    isObject: false,
    id: "id",
    words: [],
  },
};

test("the lines for a page and for a text have the link", () => {
  const [html, markdown] = snippetsOf(PICTURE);
  assert.equal(
    html.text,
    '<img src="https://cdn.example.org/latest/item/3089" alt="The &quot;Hat&quot;">',
  );
  assert.equal(markdown.text, '![The "Hat"](https://cdn.example.org/latest/item/3089)');
  const ids = snippetsOf({ ...PICTURE, type: "data" }).map(({ id }) => id);
  assert.deepEqual(ids, ["markdown", "javascript"]);
});

/** runs the lines for a program with an answer of the service, and gives back what they print */
async function printed(facts: SnippetFacts, answer: unknown) {
  const text = snippetsOf(facts).find(({ id }) => id === "javascript")?.text ?? "";
  const lines: string[] = [];
  const run = new Function("fetch", "console", `return (async () => {${text}})()`);
  await run(async () => ({ json: async () => answer }), {
    log: (line: string) => lines.push(line),
  });
  return lines;
}

test("the lines for a program print the link of every thing", async () => {
  const both = ["https://cdn.example.org/latest/item/1", "https://cdn.example.org/latest/item/2"];
  const { list } = PICTURE;
  assert.deepEqual(await printed(PICTURE, [{ id: 1 }, { id: 2 }]), both);
  const inField = { ...PICTURE, list: { ...list, field: "items", id: "key" } };
  assert.deepEqual(await printed(inField, { items: [{ key: 1 }, { key: 2 }] }), both);
  const byName = { ...PICTURE, list: { ...list, field: "items", isObject: true } };
  assert.deepEqual(await printed(byName, { items: { 1: {}, 2: {} } }), both);
  const words = { ...PICTURE, list: { ...list, url: "", words: ["1", "2"] } };
  assert.deepEqual(await printed(words, undefined), both);
});

test("a saved file is called what the link says, with the skin", () => {
  const [link] = LEAGUE_LINKS;
  const splash = { ...link, rest: "splash-art/skin/{skinId}", ending: "jpg" };
  const one = { key: "splash-art", link: splash, values: { skinId: "7" } };
  const rest = { file: "", about: "", isAsked: false };

  assert.equal(fileNameOf({ ...one, ...rest }, "lux"), "lux-splash-art-skin-7.jpg");
  assert.equal(
    fileNameOf({ ...one, ...rest, key: "-", link: { ...link, rest: "", ending: "png" } }, "3089"),
    "3089.png",
  );
  assert.equal(
    fileNameOf({ ...one, ...rest, key: "chroma/99008", link: { ...link, rest: "" } }, "lux"),
    `lux-chroma-99008.${link.ending}`,
  );
});

test("what the game has no list of is what the service says that its links take", () => {
  const links = linksOf(description, "");
  assert.deepEqual(thingsInLinks(links, "objective"), ["baron", "sand-worm"]);
  assert.deepEqual(thingsInLinks(links, "item"), []);
});
