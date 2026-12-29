// The short links in the details panel: which files the CDN is asked about, and what is done with its
// answer.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { cdnLinks } from "../../src/extensions/details/state/cdn-link.ts";

const SQUARE = "https://cdn.communitydragon.org/latest/champion/ahri/square";
const { signal } = new AbortController();

let asked: string[] = [];
let answer: () => Response;

beforeEach(() => {
  asked = [];
  answer = () => Response.json({ links: [SQUARE, `${SQUARE}/other`] });
  globalThis.fetch = async (url) => {
    asked.push(String(url));
    return answer();
  };
});

const linksIn = (patch: string, prefix: string, edition: "cn" | "global" = "global") =>
  cdnLinks({ route: { patch, prefix }, edition, signal });

test("the best link is shown, and the file is asked for once", async () => {
  const links = linksIn("lol/latest", "v1/champion-icons/");
  assert.equal(links.linkOf("103.png"), "");
  await links.ask("103.png");
  await links.ask("103.png");

  assert.equal(links.linkOf("103.png"), SQUARE);
  assert.deepEqual(asked, [
    "https://cdn.communitydragon.org/links/lol/latest/v1/champion-icons/103.png",
  ]);
});

test("a file without links is not asked for again", async () => {
  answer = () => Response.json({ links: [] });
  const links = linksIn("val/latest", "");
  await links.ask("one.png");
  await links.ask("one.png");

  assert.equal(links.linkOf("one.png"), "");
  assert.equal(asked.length, 1);
});

test("a file is asked for again when the CDN did not answer", async () => {
  const links = linksIn("lor/latest", "");
  answer = () => {
    throw new TypeError("no network");
  };
  await links.ask("one.png");
  answer = () => new Response("not JSON");
  await links.ask("one.png");
  assert.equal(links.linkOf("one.png"), "");

  answer = () => Response.json({ links: [SQUARE] });
  await links.ask("one.png");
  assert.equal(links.linkOf("one.png"), SQUARE);
});

test("the Chinese site asks its own CDN, and odd names stay whole", async () => {
  await linksIn("2xko/latest", "a b/", "cn").ask("50%#é.png");
  assert.deepEqual(asked, [
    "https://cdn.communitydragon.cn/links/2xko/latest/a%20b/50%25%23%C3%A9.png",
  ]);
});

test("pictures, sounds, videos and the models of TFT can have a link", () => {
  const league = linksIn("lol/latest", "cdragon/models/");
  for (const kind of ["image", "audio", "video"]) {
    assert.equal(league.canHave("file", kind), true, kind);
  }
  for (const kind of ["text", "bin", "font", ""]) {
    assert.equal(league.canHave("file.glb", kind), false, kind);
  }

  assert.equal(linksIn("tft/19.2", "cdragon/models/").canHave("ahri19.glb", ""), true);
  assert.equal(linksIn("tft/19.2", "cdragon/").canHave("ahri19.glb", ""), false);
  assert.equal(linksIn("", "").canHave("logo.png", "image"), false);
});
