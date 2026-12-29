// Riot's markup in the texts made ready to read: without its small icons, with a line of its own for each
// block, and with the names of other texts written as those of numbers are.
import { type Piece, readMarkup } from "../../../lib/game-text.ts";

/** "%i:scaleAP%", a picture between the words */
const ICON = /%i:[\w-]+%/g;
/** "{{ Item_Keyword_OnHit }}", where the game puts another text */
const OTHER_TEXT = /\{\{\s*([^{}]+?)\s*\}\}/g;
const NOTHING_INSIDE = /<([a-z]\w*)[^<>]*>\s*<\/\1>/gi;

/** ends of what the game draws as a block, unless a new line follows anyway */
const BLOCK_END =
  /<\/(?:titleleft|titleright|subtitleleft|subtitleright|maintext|postscripttitle|postscriptleft|postscriptright|section|infoarea|stats|p|ul|h\d)>(?!\s*<br)/gi;

const EMPTY_LINES = /(?:\s*<br\s*\/?>\s*){3,}/gi;
const EDGES = /^(?:\s|<br\s*\/?>)+|(?:\s|<br\s*\/?>)+$/gi;

/** still markup, for components/GameText */
export const tidied = (markup: string) =>
  markup
    .replace(ICON, "")
    .replace(OTHER_TEXT, (_, name: string) => `@${name.replace(/[@\s]/g, "")}@`)
    .replace(NOTHING_INSIDE, "")
    .replace(BLOCK_END, "$&<br>")
    .replace(EMPTY_LINES, "<br><br>")
    .replace(EDGES, "");

/** the words without any tags */
export const plainText = (markup: string) =>
  wordsOf(readMarkup(tidied(markup)))
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .trim();

function wordsOf(pieces: Piece[]): string {
  return pieces
    .map((piece) => {
      if (typeof piece === "string") {
        return piece;
      }
      const inside = wordsOf(piece.children);
      switch (piece.tag) {
        case "br":
        case "hr":
          return "\n";
        case "li":
          return inside.trim() ? `\n• ${inside}` : "";
        default:
          return inside;
      }
    })
    .join("");
}

/** both sides of a changed text as words; with the markup when nothing else is different */
export function sidesOf(from: string, to: string) {
  const plain = { from: plainText(from), to: plainText(to) };
  return plain.from === plain.to ? { from, to } : plain;
}
