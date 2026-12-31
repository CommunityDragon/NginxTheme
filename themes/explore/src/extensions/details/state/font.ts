// What a font looks like and what it says about its makers. A browser shows the letters of another font where
// one has none, so the font's own table of characters decides which scripts are shown. A chunk of its own
// (FontSample imports it on demand).
import { fetchWatched } from "../../../lib/fetch-watched.ts";

/** a font that the page can write with */
export interface LoadedFont {
  /** its name on this page only */
  family: string;
  /** letters of each script that it has */
  samples: string[];
  /** whose it is, as the font says it; "" when it does not */
  rights: string;
  /** the address of its licence, "" for none */
  licence: string;
  /** gives the memory back */
  forget: () => void;
}

const LATIN = "ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789";

/** a few letters of each script, in the order they are shown */
const SCRIPTS = [
  LATIN,
  "ÄÖÜß éèêç ñ ąęłż čřž őű șț ğış",
  "АБВГДЕЖЗ абвгдежз",
  "ΑΒΓΔΕΖΗΘ αβγδεζηθ",
  "あいうえお アイウエオ",
  "가나다라마바사",
  "天地玄黄 宇宙洪荒",
  "กขคง จฉชซ",
  "ابجد هوز حطي",
];

/** TrueType, OpenType with PostScript outlines, and Apple's word for the first */
const SIGNATURES = [0x00010000, 0x4f54544f, 0x74727565];

const COPYRIGHT = 0;
const LICENCE = 14;
const WINDOWS = 3;

/** where each table starts: "name", "cmap" */
function tablesOf(font: DataView) {
  const tables = new Map<string, number>();
  if (SIGNATURES.includes(font.getUint32(0))) {
    for (let index = 0; index < font.getUint16(4); index += 1) {
      const at = 12 + index * 16;
      const tag = [0, 1, 2, 3].map((byte) => String.fromCharCode(font.getUint8(at + byte)));
      tables.set(tag.join(""), font.getUint32(at + 8));
    }
  }
  return tables;
}

/** a text of the table of names, in the first language that has it */
function textIn(font: DataView, table: number, wanted: number) {
  const texts = table + font.getUint16(table + 4);
  for (let index = 0; index < font.getUint16(table + 2); index += 1) {
    const at = table + 6 + index * 12;
    if (font.getUint16(at) === WINDOWS && font.getUint16(at + 6) === wanted) {
      const length = font.getUint16(at + 8);
      const start = font.byteOffset + texts + font.getUint16(at + 10);
      return new TextDecoder("utf-16be").decode(new Uint8Array(font.buffer, start, length)).trim();
    }
  }
  return "";
}

type HasCharacter = (code: number) => boolean;

/** the table of a font with more than 65,536 characters: runs of them */
function inRuns(font: DataView, table: number): HasCharacter {
  const count = font.getUint32(table + 12);
  return (code) => {
    for (let index = 0; index < count; index += 1) {
      const at = table + 16 + index * 12;
      if (code <= font.getUint32(at + 4)) {
        return code >= font.getUint32(at);
      }
    }
    return false;
  };
}

/** the usual table: segments, of which some name the shape of each character */
function inSegments(font: DataView, table: number): HasCharacter {
  const size = font.getUint16(table + 6);
  const ends = table + 14;
  const starts = ends + size + 2;
  const offsets = starts + size * 2;
  return (code) => {
    for (let at = 0; at < size; at += 2) {
      if (code <= font.getUint16(ends + at)) {
        const start = font.getUint16(starts + at);
        const offset = font.getUint16(offsets + at);
        const isIn = code >= start;
        return (
          isIn && (offset === 0 || font.getUint16(offsets + at + offset + (code - start) * 2) > 0)
        );
      }
    }
    return false;
  };
}

/** whether a font has a character, by the largest of its tables of them */
function charactersIn(font: DataView, table: number): HasCharacter {
  const count = font.getUint16(table + 2);
  const parts = Array.from(
    { length: count },
    (_, index) => table + font.getUint32(table + 8 + index * 8),
  );
  const withFormat = (format: number) => parts.find((part) => font.getUint16(part) === format);
  const large = withFormat(12);
  const usual = withFormat(4);
  if (large !== undefined) {
    return inRuns(font, large);
  }
  return usual === undefined ? () => false : inSegments(font, usual);
}

/** what the file says about itself. A packed one (.woff2) says it to browsers only */
export function readFont(bytes: ArrayBuffer): Pick<LoadedFont, "samples" | "rights" | "licence"> {
  const font = new DataView(bytes);
  const tables = tablesOf(font);
  const names = tables.get("name");
  const characters = tables.get("cmap");
  if (names === undefined || characters === undefined) {
    return { samples: [LATIN], rights: "", licence: "" };
  }

  const has = charactersIn(font, characters);
  const isWhole = (letters: string) =>
    [...letters].every((letter) => letter === " " || has(letter.codePointAt(0) ?? 0));
  const licence = textIn(font, names, LICENCE);
  return {
    samples: SCRIPTS.filter(isWhole),
    rights: textIn(font, names, COPYRIGHT),
    licence: /^https?:\/\//.test(licence) ? licence : "",
  };
}

let count = 0;

/** reads a font and lets the page write with it */
export async function loadFont(url: string, signal: AbortSignal): Promise<LoadedFont> {
  const response = await fetchWatched(url, { signal });
  if (!response.ok) {
    throw new Error(`${response.status} ${url}`);
  }
  const bytes = await response.arrayBuffer();
  count += 1;
  const family = `sample-${count}`;
  const face = await new FontFace(family, bytes).load();
  document.fonts.add(face);
  return { ...readFont(bytes), family, forget: () => document.fonts.delete(face) };
}
