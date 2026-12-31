// "rank emblems" is in no path, "ranked-emblem" is.

/** how a word for several things ends, and how the word for one of them does */
const ENDINGS: [RegExp, string][] = [
  [/ies$/, "y"],
  [/(x|ch|sh|ss)es$/, "$1"],
  [/([^s])s$/, "$1"],
];

/** shorter words are names and codes: "sfx", "vfs" */
const SHORTEST = 4;

/** a search with each English plural as the word for one of them. Paths and patterns stay as they are */
export const oneOfEach = (text: string) =>
  text
    .split(/(\s+)/)
    .map((word) => {
      const isWord = /^[a-z_-]+$/i.test(word) && word.length >= SHORTEST;
      const ending = isWord && ENDINGS.find(([several]) => several.test(word));
      return ending ? word.replace(...ending) : word;
    })
    .join("");
