// The styles for a mouse, and the same for a finger.
import assert from "node:assert/strict";
import { test } from "node:test";
import { forTouch } from "../../../../shared/tooling/touch.ts";

const plain = (css: string) => forTouch(css).replace(/\s+/g, "");

test("what a mouse does over something, a finger does while it is down", () => {
  assert.equal(
    plain(".a:hover .b { color: red }"),
    "@media(hover:hover){.a:hover.b{color:red}}@media(hover:none){.a:active.b{color:red}}",
  );
});

test("the keyboard's half of a rule stays as it is", () => {
  assert.equal(
    plain(".a:hover, .a:focus-visible { color: red }"),
    ".a:focus-visible{color:red}" +
      "@media(hover:hover){.a:hover{color:red}}@media(hover:none){.a:active{color:red}}",
  );
});

test("a rule that is for a mouse alone is left alone, and so is a sheet without any", () => {
  const own = "@media (hover: hover) { .a:hover { color: red } }";
  assert.equal(plain(own), own.replace(/\s+/g, ""));
  assert.equal(forTouch(".a { color: red }"), ".a { color: red }");
});
