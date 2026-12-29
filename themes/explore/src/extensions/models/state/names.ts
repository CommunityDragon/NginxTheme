// The makers' names of the game's things as words, for what has no other name.

/** the parts of a name of the makers: "ElderDragon19" is "Elder", "Dragon" and "19" */
export const partsOf = (name: string) =>
  name
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1 $2")
    .replace(/([a-zA-Z])(\d)/g, "$1 $2")
    .replace(/(\d)([a-zA-Z])/g, "$1 $2")
    .split(/[\s_/]+/)
    .filter(Boolean);

/** what says nothing about a unit: whose data it is, and its set */
const EMPTY_PARTS = /^(?:da|s|minion|tactician|\d+)$/i;

/** a name of the makers as words, without what says nothing or was said: "River Sprite Bee" */
export function wordsIn(name: string) {
  const words: string[] = [];
  for (const part of partsOf(name)) {
    const isSaid = words.join("").toLowerCase().includes(part.toLowerCase());
    if (!EMPTY_PARTS.test(part) && !isSaid) {
      words.push(part);
    }
  }
  return words.join(" ");
}
