// Query parsing: each word becomes a term with the signature bits a block must have to hold it
// (./signature.ts); words with "*" are globs whose parts become unranked terms.
import type { Index } from "./search-index.ts";
import { BIGRAM_BITS, startHash, stemMix } from "./signature.ts";
import { CHAR_CLASS, encode, isWordBoundary } from "./text.ts";
import type { Glob, Term } from "./types.ts";

/** Split a query into terms (at most 16) and globs. */
export function parseTerms(index: Index, query: string): { terms: Term[]; globs: Glob[] } {
  const terms: Term[] = [];
  const globs: Glob[] = [];
  const addTerm = (text: string, rank: boolean) => {
    if (terms.length >= 16 || terms.some((term) => term.text === text && term.rank === rank))
      return;
    const lastSlash = text.lastIndexOf("/");
    const head = lastSlash < 0 ? "" : text.slice(0, lastSlash + 1);
    const tail = lastSlash < 0 ? text : text.slice(lastSlash + 1);
    terms.push({
      text,
      head,
      tail,
      rank,
      gramColumns: head && !tail ? [] : grams(index, tail),
      startColumns: tail ? startGrams(index, tail) : [],
      stemColumns: tail ? stemBits(index, tail) : [],
      wordColumns: wordGrams(text),
      canMatchName: !head || !!tail,
    });
  };
  for (const word of encode(query.trim()).split(/\s+/)) {
    if (!word) continue;
    if (word.includes("*")) {
      const parts = word.split("*").filter(Boolean);
      if (!parts.length) continue;
      globs.push({
        parts,
        anchoredStart: word[0] !== "*",
        anchoredEnd: word[word.length - 1] !== "*",
      });
      for (const part of parts) addTerm(part, false);
    } else addTerm(word, true);
  }
  return { terms, globs };
}

/** The two stem-table bits of `text` (FNV-1a, then stemMix(); as built in ./build.ts). */
function stemBits(index: Index, text: string): number[] {
  let hash = 0x811c9dc5;
  for (let k = 0; k < text.length; k++)
    hash = Math.imul(hash ^ (text.charCodeAt(k) & 255), 16777619);
  const mixed = stemMix(hash);
  return [index.stemTableOffset + (mixed & 1023), index.stemTableOffset + ((mixed >>> 10) & 1023)];
}

/** The start-table bits (first half) of `text`'s prefixes of 1..4 chars. */
function startGrams(index: Index, text: string): number[] {
  let prefixKey = 0;
  const bits: number[] = [];
  for (let k = 0; k < Math.min(text.length, 4); k++) {
    prefixKey = (prefixKey << 6) | CHAR_CLASS[text.charCodeAt(k) & 255];
    bits.push(index.startTableOffset + startHash(prefixKey, k));
  }
  return bits;
}

/** The bigrams (separator, first char) for "starts a word": any one will do. Separator classes
 *  37..40 are "_", "-", "." and space (see CHAR_CLASS). Null when the term starts with one. */
function wordGrams(text: string): number[] | null {
  if (isWordBoundary(text.charCodeAt(0))) return null;
  const firstClass = CHAR_CLASS[text.charCodeAt(0) & 255];
  const bits: number[] = [];
  for (const separatorClass of [37, 38, 39, 40]) bits.push((separatorClass << 6) | firstClass);
  return bits;
}

/** The bigram and trigram bits every block holding `text` has, without duplicates. */
function grams(index: Index, text: string): number[] {
  const bits: number[] = [];
  const seen = new Set<number>();
  const addBit = (bit: number) => {
    if (seen.has(bit)) return;
    seen.add(bit);
    bits.push(bit);
  };
  const trigramBits = index.params.tri;
  for (let i = 1; i < text.length; i++) {
    const prevClass = CHAR_CLASS[text.charCodeAt(i - 1) & 255];
    const charClass = CHAR_CLASS[text.charCodeAt(i) & 255];
    const bigram = (prevClass << 6) | charClass;
    addBit(bigram);
    // the same Fibonacci hash of 3 classes (18 bits) as addLine() in ./build.ts
    if (trigramBits && i > 1)
      addBit(
        BIGRAM_BITS +
          (Math.imul((CHAR_CLASS[text.charCodeAt(i - 2) & 255] << 12) | bigram, 0x9e3779b1) >>>
            (32 - trigramBits)),
      );
  }
  return bits;
}
