// The skin line of a bundle of VALORANT's shop (src/extensions/agents/state/bundle-themes.ts): two of its
// picture, its code and its name have to say the same.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createThemeFinder } from "../../src/extensions/agents/state/bundle-themes.ts";
import type { Bundle, Theme } from "../../src/extensions/agents/state/files.ts";

const themes = [
  { id: "theme_oni", name: "Oni", picture: "oni.png" },
  { id: "theme_oni2", name: "Oni", picture: "oni2.png" },
  { id: "theme_edge", name: "Singularity", picture: "edge.png" },
  { id: "theme_moon", name: "Aeris", picture: null },
  { id: "theme_vctcaps25_ns", name: "VCT x NS", picture: null },
] as Theme[];

const find = createThemeFinder(themes);
const themeOf = (id: string, name: string, picture = "shop.png") =>
  find({ id: `storefrontitem_${id}`, name, picture, featured: null, banner: null } as Bundle)?.id;

test("two signs that agree are enough", () => {
  assert.equal(themeOf("oni2themebundle", "Oni"), "theme_oni2");
  assert.equal(themeOf("newbundle", "Oni", "oni.png"), "theme_oni");
  // the name is another one in some languages
  assert.equal(themeOf("oni2themebundle", "鬼", "oni2.png"), "theme_oni2");
  assert.equal(themeOf("vctcaps25visitor_nsthemebundle", "VCT x NS"), "theme_vctcaps25_ns");
});

test("a name that only one skin line has is enough when nothing speaks against it", () => {
  assert.equal(themeOf("skymagebundle", "Aeris"), "theme_moon");
  assert.equal(themeOf("edgethemebundle", "Aeris"), undefined);
  assert.equal(themeOf("newbundle", "Oni"), undefined);
});

test("a bundle that brings skins back has none, whatever is on its picture", () => {
  assert.equal(themeOf("edgemega", "Run It Back: Singularity", "edge.png"), undefined);
  assert.equal(themeOf("runitback", "Run It Back"), undefined);
});
