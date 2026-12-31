// The names of animations and parts in the visitor's language. The makers put them together from few words, which
// words/<language>.json has: "names" stand on their own (run, body), and "ways" say more about one, in brackets. No
// grammar is needed for that: "Dance loop" is "Tanz (Schleife)" and "Run to idle" is "Laufen → Ruhe". A word that
// is not in the file stays as the makers wrote it.

/** the words of a language */
export interface ClipWords {
  names: Record<string, string>;
  ways: Record<string, string>;
  /** "{name} ({ways})" */
  inBrackets: string;
  /** what stands between two of them in the brackets */
  between: string;
}

/** what else the makers write for a word of the files */
const SAME: Record<string, string> = {
  anger: "angry",
  arm: "arms",
  celebration: "celebrate",
  cheer: "celebrate",
  cloak: "cape",
  close: "closed",
  cry: "crying",
  cycle: "loop",
  damaged: "damage",
  damge: "damage",
  dead: "death",
  ear: "ears",
  enter: "in",
  exit: "out",
  eye: "eyes",
  foot: "feet",
  hand: "hands",
  horn: "horns",
  into: "in",
  knockup: "knock up",
  leadin: "in",
  leadout: "out",
  leg: "legs",
  lft: "left",
  losing: "lose",
  outlines: "outline",
  prop: "props",
  rgt: "right",
  surprise: "surprised",
  tails: "tail",
  tooth: "teeth",
  var: "variant",
  variation: "variant",
  varient: "variant",
  verient: "variant",
  weapons: "weapon",
  wing: "wings",
  winning: "win",
};

/** a name of one or more words, and what the brackets behind it say */
interface Piece {
  text: string;
  isKnown: boolean;
  ways: string[];
}

/** "2", "-90" and "a" belong to the word before them */
const NUMBER = /^(?:-?\d+|[a-z])$/i;
/** the key of a spell, or the number of a twin: "(Q)" */
const BRACKETS = /^\((.+)\)$/;

/** Translates names, "Idle 1" and "Spell 1 (Q) to idle": all of a list together, as two that differ in English may
 *  come out the same, and then get a number */
export const translatorTo = (words: ClipWords) => (labels: string[]) => {
  const seen = new Map<string, number>();
  return labels.map((label) => {
    const sides = sidesOf(label, words);
    if (!sides) {
      return label;
    }
    const text = written(sides, words);
    const count = (seen.get(text) ?? 0) + 1;
    seen.set(text, count);
    if (count > 1) {
      sides.at(-1)?.at(-1)?.ways.push(String(count));
    }
    return count > 1 ? written(sides, words) : text;
  });
};

/** what an animation leads from and to, or all of the name; undefined when no word of it is known */
function sidesOf(label: string, words: ClipWords) {
  const sides = label.split(/(?:^| )(?:in)?to /i).map((side) => side.split(" ").filter(Boolean));
  const isKnown = (part: string) => wordFor(words.names, part) ?? wordFor(words.ways, part);
  return sides.flat().some(isKnown) ? sides.map((parts) => piecesOf(parts, words)) : undefined;
}

function piecesOf(parts: string[], { names, ways }: ClipWords) {
  const pieces: Piece[] = [];
  /** ways in front of the name that they are about: "Open mouth" */
  let early: string[] = [];
  /** the last word was one, and not a name */
  let isAfterWay = false;

  function addName(text: string, own: string[]) {
    pieces.push({ text, isKnown: true, ways: own });
    early = [];
    isAfterWay = false;
  }

  /** without a name that they are about the first of them is one */
  function nameEarly() {
    const [first, ...others] = early;
    if (first !== undefined) {
      addName(capitalized(first), others);
    }
  }

  function addNumber(number: string, before: string) {
    const last = pieces.at(-1);
    const list = last?.ways ?? early;
    if (last && !isAfterWay) {
      last.text += ` ${number}`;
    } else if (!isAfterWay) {
      addPlain(number);
    } else if (BRACKETS.test(before)) {
      // the key of a spell has no number of its own
      list.push(number);
    } else {
      list.push(`${list.pop()} ${number}`);
    }
  }

  function addPlain(word: string) {
    nameEarly();
    const last = pieces.at(-1);
    if (last && last.ways.length === 0 && !last.isKnown) {
      last.text += ` ${word}`;
    } else {
      pieces.push({ text: word, isKnown: false, ways: [] });
    }
    isAfterWay = false;
  }

  for (let place = 0; place < parts.length; place += 1) {
    const part = parts[place];
    const pair = wordFor(names, `${part} ${parts[place + 1]}`);
    const name = pair ?? wordFor(names, part);
    const way = wordFor(ways, part) ?? BRACKETS.exec(part)?.[1];
    if (name !== undefined) {
      addName(name, early);
      place += pair === undefined ? 0 : 1;
    } else if (way !== undefined) {
      (pieces.at(-1)?.ways ?? early).push(way);
      isAfterWay = true;
    } else if (NUMBER.test(part)) {
      addNumber(part, parts[place - 1]);
    } else {
      addPlain(part);
    }
  }
  nameEarly();
  return pieces;
}

const capitalized = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

function wordFor(words: Record<string, string>, part: string) {
  const word = part.toLowerCase();
  const key = Object.hasOwn(SAME, word) ? SAME[word] : word;
  return Object.hasOwn(words, key) ? words[key] : undefined;
}

const written = (sides: Piece[][], words: ClipWords) =>
  sides
    .map((pieces) => sideText(pieces, words))
    .join(" → ")
    .trim();

function sideText(pieces: Piece[], words: ClipWords) {
  return pieces
    .map(({ text, isKnown, ways }, place) => {
      const isBesideName = isKnown && pieces[place - 1]?.isKnown;
      const start = isBesideName ? " · " : " ";
      return (place > 0 ? start : "") + withWays(text, ways, words);
    })
    .join("");
}

/** "Tanz (Schleife, 2)" */
export const withWays = (name: string, ways: string[], { inBrackets, between }: ClipWords) =>
  ways.length === 0
    ? name
    : inBrackets.replace("{name}", () => name).replace("{ways}", () => ways.join(between));
