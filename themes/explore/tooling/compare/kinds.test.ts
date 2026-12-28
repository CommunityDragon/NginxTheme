// The button in the details panel and the links in "What changed" are there for the same files.
import assert from "node:assert/strict";
import { it } from "node:test";
import manifest from "../../src/extensions/compare/manifest.ts";
import { COMPARABLE } from "../../src/lib/compare-url.ts";

it("offers the comparison for the files that lib/compare-url.ts lists", () => {
  assert.equal(manifest.contributes.fileActions[0].match, COMPARABLE.source);
});
