// The game's texts with their tags ("<magicDamage>…</magicDamage>") as pieces to draw.

/** a stretch of text, or a tag with what is inside */
export type Piece = string | Tagged;

export interface Tagged {
  /** in lower case; "br" for a new line */
  tag: string;
  children: Piece[];
  /** what a <keyword of="Challenger"> or a <card of="01DE012"> is about */
  of?: string;
  /** of <number>: which formula or value it is, and how the text writes it */
  number?: NumberTag;
}

export interface NumberTag {
  /** the name of a formula or a value */
  of: string;
  /** 0.5 is written as 50 with times 100 */
  times: number;
  unit: string;
}

/** what the game fills in: "@TotalDamage@" */
export const VARIABLE = /(@[^@\s]+@)/;
/** one that has no name, only a place: "@f1@", or "@f1.1@" for one decimal */
const NAMELESS = /^@f\d+(\.\d+)?@$/;

/** how a view writes a variable: its name, "?" without one */
export const variableName = (variable: string) =>
  NAMELESS.test(variable) ? "?" : variable.slice(1, -1);

const TAG = /<(\/?)([a-z][\w-]*)([^>]*)>|\n/gi;
const ATTRIBUTE = /([\w-]+)=["']([^"']*)["']/g;
/** tags that nothing is inside of */
const SINGLE = new Set(["br", "hr", "img"]);

const ENTITIES: Record<string, string> = {
  "&nbsp;": "\u00a0",
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
};

const decode = (text: string) => text.replace(/&\w+;/g, (entity) => ENTITIES[entity] ?? entity);

/** reads a text; a tag that is never closed ends with the one around it */
export function readMarkup(markup: string): Piece[] {
  const root: Tagged = { tag: "", children: [] };
  const open = [root];
  let start = 0;

  for (const match of markup.matchAll(TAG)) {
    const inside = open[open.length - 1];
    const [whole, slash, name = "br", rest = ""] = match;
    const tag = name.toLowerCase();
    if (match.index > start) {
      inside.children.push(decode(markup.slice(start, match.index)));
    }
    start = match.index + whole.length;

    if (slash) {
      const at = open.map((one) => one.tag).lastIndexOf(tag);
      open.length = at > 0 ? at : open.length;
      continue;
    }
    const piece: Tagged = { tag, children: [] };
    const attributes = attributesIn(rest);
    if (tag === "number") {
      piece.number = numberTag(attributes);
    } else if (attributes.of) {
      piece.of = attributes.of;
    }
    inside.children.push(piece);
    if (!SINGLE.has(tag)) {
      open.push(piece);
    }
  }

  if (start < markup.length) {
    open[open.length - 1].children.push(decode(markup.slice(start)));
  }
  return root.children;
}

function attributesIn(text: string) {
  const found: Record<string, string | undefined> = {};
  for (const [, name, value] of text.matchAll(ATTRIBUTE)) {
    found[name] = value;
  }
  return found;
}

const numberTag = ({ of = "", times = "1", unit = "" }: ReturnType<typeof attributesIn>) =>
  ({ of, times: Number(times), unit }) satisfies NumberTag;

/** what is written in a piece, without its tags */
export const textOf = (pieces: Piece[]): string =>
  pieces.map((piece) => (typeof piece === "string" ? piece : textOf(piece.children))).join("");

const RANK_LIST = /-?[\d.]+(?:\/-?[\d.]+)+/;

/** cuts a list with a number per rank (or per star) out of a text: "for ", "1/1.5/2", " seconds" */
export function ranksIn(text: string, ranks: number) {
  const match = RANK_LIST.exec(text);
  const numbers = match?.[0].split("/") ?? [];
  if (!match || numbers.length !== ranks) {
    return undefined;
  }
  return {
    before: text.slice(0, match.index),
    numbers,
    after: text.slice(match.index + match[0].length),
  };
}
