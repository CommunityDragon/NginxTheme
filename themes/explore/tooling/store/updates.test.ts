// What the registry's news does to the extensions a visitor added (src/extensions/store/state).
import assert from "node:assert/strict";
import { test } from "node:test";
import { type Entry, readEntry, textIn } from "../../src/extensions/store/state/entry.ts";
import {
  type Added,
  applyRegistry,
  asksForMore,
  type Blocked,
  waitingUpdate,
} from "../../src/extensions/store/state/updates.ts";

const RAW = {
  id: "someone.colors",
  version: "1.0.0",
  api: 1,
  name: { en: "Colors", de: "Farben" },
  description: { en: "Shows colors" },
  icon: "x/someone.colors/1.0.0/icon.svg",
  places: ["details.top"],
  permissions: ["files"],
};

function entry(more: object = {}): Entry {
  const read = readEntry({ ...RAW, ...more });
  assert.ok(read);
  return read;
}

const after = (before: Added, newest: Entry, blocked: Blocked[] = []) =>
  applyRegistry({ [before.entry.id]: before }, { extensions: [newest], blocked })[before.entry.id];

test("an entry that is not one is refused", () => {
  assert.equal(entry().category, "other");
  const wrong = [
    { id: "palette" },
    { id: "a.b.c" },
    { id: "../x.y" },
    { version: "1.0" },
    { version: "1.0.0/../.." },
    { permissions: ["everything"] },
    { places: ["body"] },
    { hosts: ["http://example.com"] },
    { hosts: ["https://example.com; script-src *"] },
    { name: "Colors" },
  ];
  for (const more of wrong) {
    assert.equal(readEntry({ ...RAW, ...more }), null, JSON.stringify(more));
  }
  assert.equal(readEntry(null), null);
});

test("a text falls back to English", () => {
  assert.equal(textIn(RAW.name, "de"), "Farben");
  assert.equal(textIn(RAW.name, "fr"), "Colors");
});

test("a new version that asks for nothing more replaces the old one", () => {
  const before = { entry: entry(), isOn: true };
  assert.equal(after(before, entry({ version: "1.0.1" })).entry.version, "1.0.1");
  assert.equal(after(before, entry()), before);
});

test("one that asks for more waits, and says for what", () => {
  const before = { entry: entry(), isOn: true };
  const newest = entry({
    version: "1.1.0",
    permissions: ["files", "clipboard"],
    hosts: ["https://a.example"],
  });
  assert.equal(after(before, newest), before);
  assert.equal(waitingUpdate(before, { extensions: [newest], blocked: [] }), newest);
  assert.deepEqual(asksForMore(before.entry, newest), {
    permissions: ["clipboard"],
    hosts: ["https://a.example"],
  });
});

test("a pulled version is turned off, and one that repairs it starts again", () => {
  const before = { entry: entry(), isOn: true };
  const pulled = [{ id: "someone.colors", versions: ["1.0.0"] }];
  const stopped = after(before, entry(), pulled);
  assert.deepEqual([stopped.isOn, stopped.stopped], [false, "blocked"]);
  assert.equal(after(before, entry(), [{ id: "someone.colors" }]).stopped, "blocked");

  const repaired = after(stopped, entry({ version: "1.0.1" }), pulled);
  assert.deepEqual([repaired.isOn, repaired.stopped], [true, undefined]);
});

test("one the visitor turned off stays off after an update", () => {
  const before = { entry: entry(), isOn: false };
  assert.equal(after(before, entry({ version: "1.0.1" })).isOn, false);
});
