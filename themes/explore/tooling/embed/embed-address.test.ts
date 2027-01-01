// The addresses of embedded views, and the line of HTML with one: what anybody may have typed into them.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  embedAddress,
  embedLine,
  fullPageOf,
  isEmbedAsked,
  readEmbedWords,
} from "../../src/lib/embed-address.ts";

const PLAIN = { hasControls: true, background: "", isTurning: false, lang: "" };
const AHRI = "https://explore.example/lol/latest/game/data/characters/ahri/?view=model#skin=15";

const wordsIn = (query: string) => readEmbedWords(new URLSearchParams(query));

test("only embed=1 asks for the stage alone", () => {
  assert.equal(isEmbedAsked(new URLSearchParams("view=model&embed=1")), true);
  for (const query of ["view=model", "embed=0", "embed=", "embed=true", "embed=11", "EMBED=1"]) {
    assert.equal(isEmbedAsked(new URLSearchParams(query)), false, query);
  }
});

test("an address without more words is the plain stage", () => {
  assert.deepEqual(wordsIn("view=model&embed=1"), PLAIN);
});

test("each word is read", () => {
  assert.deepEqual(wordsIn("controls=0&background=1B2838&turn=1&lang=pt-BR"), {
    hasControls: false,
    background: "1b2838",
    isTurning: true,
    lang: "pt-BR",
  });
  assert.equal(wordsIn("background=transparent").background, "transparent");
  assert.equal(wordsIn("background=%23ff8800").background, "ff8800");
});

test("a value that is none counts as not said", () => {
  const hostile = [
    "background=red;x",
    "background=red",
    "background=fff",
    "background=ff00zz",
    "background=url(//evil.example)",
    "background=000000;background:url(x)",
    "background=000000%0a",
    `background=${"f".repeat(100_000)}`,
    "lang=../x",
    "lang=de/../../x",
    "lang=%3Cscript%3E",
    "lang=__proto__",
    "lang=constructor",
    `lang=${"d".repeat(100_000)}`,
    "turn=2",
    "turn=yes",
    "controls=no",
    "controls=",
  ];
  for (const query of hostile) {
    assert.deepEqual(wordsIn(query), PLAIN, query.slice(0, 60));
  }
});

test("the full page has the view's own words and nothing of ours", () => {
  assert.equal(
    fullPageOf(
      "https://explore.example/val/latest/?view=map&map=ascent&embed=1&controls=0&background=ffffff&turn=1&lang=de#at=1,2,3,4,5,6",
    ),
    "https://explore.example/val/?view=map&map=ascent#at=1,2,3,4,5,6",
  );
  assert.equal(fullPageOf(AHRI), AHRI);
  const folder = "https://explore.example/lol/latest/?view=files";
  assert.equal(fullPageOf(folder), folder);
});

test("an embedded address says only what is not usual", () => {
  const { origin, pathname } = new URL(AHRI);
  const page = origin + pathname;
  assert.equal(embedAddress(AHRI), `${page}?view=model&embed=1#skin=15`);
  assert.equal(
    embedAddress(AHRI, { hasControls: false, background: "transparent", isTurning: true }),
    `${page}?view=model&embed=1&controls=0&background=transparent&turn=1#skin=15`,
  );
  // what an address had said before is not kept
  assert.equal(
    embedAddress(embedAddress(AHRI, { background: "ffffff" }), { lang: "de" }),
    `${page}?view=model&embed=1&lang=de#skin=15`,
  );
});

test("what is written can be read", () => {
  const words = { hasControls: false, background: "a1b2c3", isTurning: true, lang: "zh-CN" };
  assert.deepEqual(readEmbedWords(new URL(embedAddress(AHRI, words)).searchParams), words);
});

test("the line fits a phone and has its height from the start", () => {
  assert.equal(
    embedLine({ address: embedAddress(AHRI), title: "Ahri", width: 16, height: 9 }),
    '<iframe src="https://explore.example/lol/latest/game/data/characters/ahri/?view=model&amp;embed=1#skin=15" title="Ahri" loading="lazy" allowfullscreen style="width:100%;aspect-ratio:16/9;border:0"></iframe>',
  );
  const own = embedLine({
    address: embedAddress(AHRI, { background: "transparent" }),
    title: "Ahri",
    width: 640,
    height: 400,
    isLimited: true,
  });
  assert.match(
    own,
    /style="width:100%;max-width:640px;aspect-ratio:8\/5;border:0;color-scheme:light"/,
  );
});

test("a name cannot leave the line", () => {
  const line = embedLine({
    address: `${embedAddress(AHRI)}&clip="><script>`,
    title: 'K/DA "ALL OUT" <img src=x onerror=alert(1)> & more',
    width: 1,
    height: 1,
  });
  assert.equal(line.match(/[<>]/g)?.length, 4);
  assert.equal(line.match(/"/g)?.length, 8);
  assert.match(
    line,
    /title="K\/DA &quot;ALL OUT&quot; &lt;img src=x onerror=alert\(1\)&gt; &amp; more"/,
  );
});

test("both live addresses work directly in a frame", () => {
  for (const path of ["/val/", "/val/latest/"]) {
    const address = `https://explore.example${path}?view=map&map=ascent`;
    assert.equal(embedAddress(address), `${address}&embed=1`);
    assert.equal(
      fullPageOf(embedAddress(address)),
      "https://explore.example/val/?view=map&map=ascent",
    );
  }
});
