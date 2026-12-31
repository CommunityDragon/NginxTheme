// The name of a game mode that came after the page was written (src/lib/mode-names.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { known } from "../list-library.ts";

const asked: string[] = [];
const words = [
  { kind: "mode", id: "CHERRY", name: "Arena" },
  { kind: "mode", id: "PAPERFOLD", name: "Paper Storm" },
  { kind: "mode", id: "WIP_7", name: "" },
  { kind: "rarity", id: "epic", name: "Epic" },
];
globalThis.fetch = async (url) => {
  asked.push(String(url));
  return Response.json({ items: [], words });
};
Object.assign(globalThis, { location: { pathname: "/lol/pbe/" } });

const { modeName } = await import("../../src/lib/mode-names.ts");

test("a mode has its name from the files, which are asked for once and only when it is not known", async () => {
  const t = known("mode_paperfold", "mode_wip_7");
  assert.equal(modeName(t, "CHERRY"), "text: mode_cherry");
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.deepEqual(asked, []);

  assert.equal(modeName(t, "paperfold"), "Paperfold");
  while (modeName(t, "paperfold") === "Paperfold") {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  assert.equal(modeName(t, "PAPERFOLD"), "Paper Storm");
  assert.equal(modeName(t, "WIP_7"), "WIP 7");
  assert.deepEqual(asked, ["/lol/pbe/cdragon/light-lists/items/en_us.json"]);
});
