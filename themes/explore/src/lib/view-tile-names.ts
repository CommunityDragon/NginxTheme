/** a tile's name (champion grid, TFT unit pool), set to fit its tile: smaller so a long word holds one line
 *  (--w: the longest word's width in letters, a CJK one about two). Only a word too long for the narrowest
 *  tile even at the smallest size (wider than `lim` letters) takes hyphens, one per run of consonants between
 *  two vowels, before the letters a syllable can start with (Fiddle-sticks, Kluft-krabbler, Dornen-rücken,
 *  Argogran-chio, остро-клюв), where the browser has no hyphenation for the language, instead of breaking at
 *  any letter with none. A word that fits takes none: a hyphen there let the line fill up to it
 *  ("Mama Sch-nabel") where the whole word fits the next line */

// a vowel by its base letter (ą, ę, ő, ё and ά count), save the Cyrillic short й
const V = /[aeiouyæøœıаеиоуыэюяіїєαεηιουω]/i;
const vow = (c = "") => !/[йЙ]/.test(c) && V.test(c.normalize("NFD").charAt(0));
const con = (c = "") => /\p{L}/u.test(c) && !vow(c);
// what a syllable can start with: one consonant, a stop before l / r (bl, kr, тр, πλ), a digraph (ch, ck, sch,
// th, dz, rz, sz, μπ, ντ, γκ), any of those after an s (st, str, ст, στ)
const ONSET =
  /^(?:[sсσ]?(?:[bcdfgkptvбвгдкптфβγδθκπτφχ][lrлрλρ]|c[hkz]|[pstgwkz]h|[sdr][zżź]|[cz]s|μπ|ντ|γκ|τ[σζ]|[κπφχ][τθ]|\p{L})|sch[lmnrw]?)$/iu;
const cut = (w: string) => {
  const a = [...w];
  const at = new Set<number>();
  for (let s = 1; s < a.length; s++) {
    if (!vow(a[s - 1]) || !con(a[s])) continue;
    let e = s;
    while (con(a[e])) e++;
    if (vow(a[e])) {
      let i = s;
      while (i < e - 1 && !ONSET.test(a.slice(i, e).join(""))) i++;
      // no part shorter than four letters (Heimer-dinger, not Heimerdin-ger)
      if (i >= 4 && i <= a.length - 4) at.add(i);
    }
    s = e;
  }
  return a.map((c, i) => (at.has(i) ? `\u00ad${c}` : c)).join("");
};
export const shy = (n: string, lim: number) =>
  n
    .split(" ")
    .map((w) =>
      w
        .split("-")
        .map((p) => (wide(p) > lim ? cut(p) : p))
        .join("-"),
    )
    .join(" ")
    // a short Kog'Maw is too short for a hyphen, yet at the smallest size it still overflows a TFT team slot by a
    // fraction of a pixel; let it wrap after the apostrophe (Kog' / Maw) rather than at an arbitrary letter
    .replace(/(\p{L}['’])(?=\p{L})/gu, "$1\u200b");
/** a letter's advance in 0.6em units, from Inter 650 (rounded up per band): counting every letter alike sized
    "Warwick" or "Kog'Maw" too large for a TFT team slot, where it then broke mid-word without a hyphen */
const em = (c: string) =>
  /[\u1100-\u11ff\u2e80-\ua4cf\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/.test(c)
    ? 1.7
    : /[W\u0428\u0429\u042e\u0416]/.test(c)
      ? 1.8
      : /[mwM\u041c\u039c\u043c\u044b\u0436\u0448\u0449\u044e\u0444\u03c6\u03c8\u03c9\u044a\u042b\u03a6\u03a8\u0414\u042a]/.test(
            c,
          )
        ? 1.55
        : /[ijl\u0142I\u0399\u03b9]/.test(c)
          ? 0.5
          : /[t'.,]/.test(c)
            ? 0.65
            : /[fr\u0433-]/.test(c)
              ? 0.8
              : /\p{Lu}/u.test(c)
                ? 1.25
                : 1.05;
/** the widest word (a hyphenated one in its parts: the line can break after the hyphen), or for a name of
 *  several words the longer of its two lines where they come out shortest: sized by its longest word alone,
 *  "Νούνου και Γουίλαμπ" took three lines in a two-line tile and lost the last */
export const wide = (n: string) => {
  const t = n.match(/[^ -]*-|[^ -]+/g) ?? [n];
  const w = t.map((p) => [...p].reduce((k, c) => k + em(c), 0));
  // the width of words a..b-1 on one line, a space about half a letter
  const line = (a: number, b: number) =>
    w
      .slice(a, b)
      .reduce((k, x, i) => k + x + (a + i < b - 1 && !t[a + i].endsWith("-") ? 0.5 : 0), 0);
  let two = 0;
  for (let k = 1; k < t.length; k++) {
    const m = Math.max(line(0, k), line(k, t.length));
    two = k === 1 || m < two ? m : two;
  }
  return Math.max(...w, two);
};
