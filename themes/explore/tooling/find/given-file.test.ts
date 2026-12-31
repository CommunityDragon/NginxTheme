// Which picture of a paste or a drop counts (src/lib/given-file.ts). node knows no fields, so one is invented.
import assert from "node:assert/strict";
import { test } from "node:test";
import { hasFiles, pastedPicture, pictureIn } from "../../src/lib/given-file.ts";

class Field {}
Object.assign(globalThis, { HTMLInputElement: Field });

const file = (name: string, type: string) => ({ name, type }) as File;
const transfer = (files: File[], text = "") =>
  ({ files, types: files.length > 0 ? ["Files"] : ["text/plain"], getData: () => text }) as never;
const paste = (files: File[], text: string, target: unknown) =>
  pastedPicture({ clipboardData: transfer(files, text), target } as never);

const picture = file("icon.png", "image/png");

test("the first picture counts, whatever else comes with it", () => {
  const other = file("second.webp", "image/webp");
  assert.equal(pictureIn(transfer([file("notes.txt", "text/plain"), picture, other])), picture);
});

test("a file that says nothing of its kind counts when there is no picture", () => {
  const unknown = file("icon", "");
  assert.equal(pictureIn(transfer([unknown])), unknown);
  assert.equal(pictureIn(transfer([unknown, picture])), picture);
  assert.equal(pictureIn(transfer([file("notes.txt", "text/plain")])), undefined);
  assert.equal(pictureIn(null), undefined);
});

test("text that is dragged is no file", () => {
  assert.equal(hasFiles(transfer([], "words")), false);
  assert.equal(hasFiles(transfer([picture])), true);
  assert.equal(hasFiles(null), false);
});

test("a copied table with a picture of itself is text in a field, and a picture elsewhere", () => {
  assert.equal(paste([picture], "a\tb", new Field()), undefined);
  assert.equal(paste([picture], "a\tb", {}), picture);
});

test("a copied file is a picture in a field too: its name is no text", () => {
  assert.equal(paste([picture], "icon.png", new Field()), picture);
  assert.equal(paste([picture], "file:///home/me/icon.png", new Field()), picture);
  assert.equal(paste([picture], "", new Field()), picture);
});
