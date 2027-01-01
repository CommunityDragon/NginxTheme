// The page of the games with lists of their sounds (src/extensions/sounds): its address, how lines become
// rows, and the zip file it saves them in.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";

const { createAddress, languagesInAddress, pickedIn } = await import(
  "../../src/extensions/sounds/state/list-address.ts"
);
const league = await import("../../src/extensions/sounds/state/address.ts");
const { momentsOf, narrowed, rowsByMoment } = await import(
  "../../src/extensions/sounds/state/rows.ts"
);
const { asWords, unglued, withoutNumber } = await import(
  "../../src/extensions/sounds/state/words.ts"
);
const { zipOf } = await import("../../src/lib/zip-file.ts");
const { recordingsOf } = await import("../../src/extensions/sounds/state/files.ts");
const { addressIn } = await import("../../src/extensions/sounds/state/recordings.ts");
const { hasSoundLists, soundListUrl } = await import("../../src/lib/sounds-url.ts");

const LISTS = ["weapons", "agents"];

test("the address says the list, the languages, the filters and the line, and is read the same", () => {
  const { read, write } = createAddress(LISTS, () => "agents", languagesInAddress);
  const full =
    "?view=sounds&list=wushu&lang=ja_jp&to=en_us&kind=effects&moment=kill&about=thorne&q=ace+up&line=e02_kill";
  address.search = full;
  assert.equal(write(read()), full);
  assert.equal(read().kind, "agents");
  assert.deepEqual(pickedIn(read().part), {
    kind: "effects",
    moment: "kill",
    about: "thorne",
    text: "ace up",
    line: "e02_kill",
  });

  // the code of a card stays as it is written
  address.search = "?view=sounds&list=01PZ040&skin=01PZ040T1";
  assert.equal(write(read()), address.search);
});

test("the names of a group have an address, and what is looked for in them", () => {
  const { read, write } = createAddress(LISTS, () => "", languagesInAddress);
  for (const search of ["?view=sounds", "?view=sounds&show=agents&q=vi"]) {
    address.search = search;
    assert.equal(write(read()), search);
  }
  address.search = "?view=sounds&show=nothing";
  assert.equal(write(read()), "?view=sounds");
});

test("League's champions, banks and lists have their own addresses", () => {
  const { read, write } = league.createAddress(league.languageInAddress);
  for (const search of [
    "?view=sounds",
    "?view=sounds&show=others&q=baron",
    "?view=sounds&champion=ahri",
    "?view=sounds&champion=ahri&skin=14&lang=ja_jp&kind=effects",
    "?view=sounds&bank=mus_map11",
  ]) {
    address.search = search;
    assert.equal(write(read()), search);
  }
});

test("only versions with lists have the page", () => {
  const cases: [string, boolean][] = [
    ["val/latest", true],
    ["val/07.06.00.983570", true],
    ["val/07.05.00.970000", false],
    ["val/11.00.00.3635925", false],
    ["2xko/1.3.3", true],
    ["2xko/1.0.1", false],
    ["tft/pbe", true],
    ["lol/latest", false],
    ["lor/latest", true],
    ["lor/6.11.43", true],
    // nothing that a browser plays
    ["lor/6.10.25", false],
    ["lor/10.1.2", true],
  ];
  for (const [version, has] of cases) {
    assert.equal(hasSoundLists(version), has, version);
  }
  assert.equal(soundListUrl("tft/latest", 20001), "/tft/?view=sounds&list=20001");
});

test("the makers' names become words", () => {
  assert.equal(asWords("last-of-half"), "Last of half");
  assert.equal(asWords("s1_crc_air"), "S1 crouching air");
  assert.equal(withoutNumber("kill_ace_02"), "kill_ace");
  assert.equal(withoutNumber("move2dfirst01"), "move2dfirst");
  assert.equal(unglued("matchenemyelimination"), "match enemy elimination");
  assert.equal(unglued("teamorb"), "teamorb");
});

const said = (id: string, moment: string, title: string, more: object = {}) => ({
  line: { id, recordings: {} },
  said: { moment, title, ...more },
});

const LINES = [
  said("b", "spike", "Spike down"),
  said("a", "kill", "Sage", { about: "thorne" }),
  said("c", "kill", "Ace"),
  said("d", "kill", "General", { isGeneral: true }),
  said("e", "kill", "Ace"),
  said("f", "other", "Laugh"),
  said("g", "dance", "Dance"),
];
const nameOf = (id: string) => (id === "thorne" ? "Sage" : "");

test("the moments come in the order of the game, those it does not know after them", () => {
  assert.deepEqual(momentsOf(LINES, ["kill", "spike", "ultimate"]), [
    "kill",
    "spike",
    "dance",
    "other",
  ]);
});

test("lines that say the same are one row: the general one first, those about somebody last", () => {
  const [kills] = rowsByMoment(LINES, ["kill", "spike"], "en");
  assert.deepEqual(
    kills.rows.map(({ said: { title }, lines }) => [title, lines.map(({ id }) => id).join()]),
    [
      ["General", "d"],
      ["Ace", "c,e"],
      ["Sage", "a"],
    ],
  );
});

test("lines are narrowed down by moment, by whom they are about, and by every typed word", () => {
  const idsWith = (left: object) =>
    narrowed(LINES, { moment: "", about: "", text: "", ...left }, nameOf)
      .map(({ line }) => line.id)
      .join();
  assert.equal(idsWith({}), "b,a,c,d,e,f,g");
  assert.equal(idsWith({ moment: "kill", text: "ace" }), "c,e");
  assert.equal(idsWith({ about: "thorne" }), "a");
  assert.equal(idsWith({ text: "down SPIKE" }), "b");
  assert.equal(idsWith({ text: "down sage" }), "");
});

test("a recording is of a language or of all, a file or a place in one", () => {
  const line = {
    id: "x",
    file: "vo.zip",
    recordings: { en_us: [{ start: 10, size: 5, type: "ogg" }], all: [{ file: "a/1.ogg" }] },
  };
  assert.deepEqual(
    recordingsOf(line, "en_us").map((one) => addressIn(line, one)),
    ["vo.zip#10"],
  );
  assert.deepEqual(
    recordingsOf(line, "ja_jp").map((one) => addressIn(line, one)),
    ["a/1.ogg#"],
  );
});

test("a zip file has every recording as it is, and a list of them", async () => {
  const bytesOf = (text: string) => new TextEncoder().encode(text);
  const entries = [
    { name: "wushu/kill/1.ogg", bytes: bytesOf("123456789") },
    { name: "wushu/技能.ogg", bytes: bytesOf("two") },
  ];
  const zip = new DataView(await zipOf(entries).arrayBuffer());
  const textAt = (at: number, length: number) =>
    new TextDecoder().decode(new Uint8Array(zip.buffer, at, length));

  const end = zip.byteLength - 22;
  assert.equal(zip.getUint32(end, true), 0x06054b50);
  assert.equal(zip.getUint16(end + 10, true), entries.length);

  // each entry of the list leads to its file
  let at = zip.getUint32(end + 16, true);
  for (const { name, bytes } of entries) {
    const nameLength = zip.getUint16(at + 28, true);
    assert.equal(textAt(at + 46, nameLength), name);
    const file = zip.getUint32(at + 42, true);
    assert.equal(zip.getUint32(file, true), 0x04034b50);
    assert.equal(textAt(file + 30 + nameLength, bytes.length), new TextDecoder().decode(bytes));
    at += 46 + nameLength;
  }

  // the checksum that every description of CRC-32 has for these nine digits
  assert.equal(zip.getUint32(14, true), 0xcbf43926);
});
