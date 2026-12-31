// The questions to /find, and what its answers mean.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { FindError, find } from "../../src/extensions/find/state/service.ts";

const { fetch } = globalThis;
afterEach(() => {
  globalThis.fetch = fetch;
});
const { signal } = new AbortController();

/** what was asked last */
let last: { url: string; init?: RequestInit } = { url: "" };
function answerWith(status: number, body = '{"found":[]}', type = "application/json") {
  globalThis.fetch = async (url, init) => {
    last = { url: String(url), init };
    return new Response(body, { status, headers: { "content-type": type } });
  };
}

test("the questions", async () => {
  answerWith(200);
  await find({ words: "red & blue" }, "tft", signal);
  assert.equal(last.url, "/find?limit=49&game=tft&q=red%20%26%20blue");
  await find({ like: "lol/latest/a b/x.png" }, "", signal);
  assert.equal(last.url, "/find?limit=49&like=lol/latest/a%20b/x.png");
  const picture = new Blob(["x"], { type: "image/webp" });
  await find({ picture }, "", signal);
  assert.equal(last.url, "/find?limit=49");
  assert.equal(last.init?.method, "POST");
  assert.equal(last.init?.body, picture);
});

async function troubleWith(status: number, query: Parameters<typeof find>[0], type?: string) {
  answerWith(status, undefined, type);
  const error = await find(query, "", signal).catch((reason) => reason);
  assert.ok(error instanceof FindError);
  return error.trouble;
}

test("what went wrong", async () => {
  const picture = new Blob(["x"]);
  assert.equal(await troubleWith(503, { words: "x" }), "busy");
  assert.equal(await troubleWith(503, { words: "x" }, "text/html"), "busy");
  assert.equal(await troubleWith(429, { picture }), "busy");
  assert.equal(await troubleWith(400, { picture }), "unreadable");
  assert.equal(await troubleWith(413, { picture }), "unreadable");
  assert.equal(await troubleWith(404, { like: "lol/latest/x.png" }), "gone");
  assert.equal(await troubleWith(500, { words: "x" }), "away");
});

test("a page of the site is not an answer", async () => {
  assert.equal(await troubleWith(404, { like: "lol/latest/x.png" }, "text/html"), "away");
  assert.equal(await troubleWith(200, { words: "x" }, "text/html"), "away");
});

test("a picture of ours stands before those like it", async () => {
  answerWith(200, '{"asked":{"path":"x"},"found":[{"path":"y"}]}');
  const found = await find({ like: "lol/latest/x" }, "", signal);
  assert.deepEqual(
    found.map(({ path }) => path),
    ["x", "y"],
  );
});

test("an answer without pictures", async () => {
  answerWith(200, '{"found":null}');
  assert.deepEqual(await find({ words: "x" }, "", signal), []);
});
