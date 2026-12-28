// Messages between the compare page (extensions/compare/state/compare.ts) and its worker: the page
// sends the addresses of both versions of a file, the worker posts back what is different.

/** how a file is read */
export type Kind = "json" | "text" | "bytes";

export interface CompareRequest {
  before: string;
  after: string;
  kind: Kind;
}

/** what happened to a value, or to everything in a group */
export type Fate = "changed" | "added" | "removed";

/** one side of a difference */
export interface Side {
  text: string;
  /** a sentence, whose words can be compared, or an object, whose lines matter */
  shape: "value" | "words" | "object";
  /** it was longer than the page shows */
  isCut?: boolean;
}

/** a value that is not the same in both versions */
export interface Difference {
  fate: Fate;
  /** the way to it: ["mDataValues", "BaseDamage", "mValues"] */
  path: string[];
  before?: Side;
  after?: Side;
}

/** the differences inside one entry of the file, such as an item or a spell */
export interface Group {
  /** "" for values at the top of the file */
  name: string;
  /** what the game calls such an entry: "SpellObject" */
  type?: string;
  fate: Fate;
  differences: Difference[];
  /** other entries that changed in the same way */
  alike?: string[];
}

export interface Line {
  fate: Fate | "same";
  text: string;
  /** its number in either version */
  before?: number;
  after?: number;
  /** the text in pieces, those marked that are not in the line it stands against */
  pieces?: { text: string; isMarked: boolean }[];
}

/** lines that belong together, with a few unchanged ones around them */
export interface Hunk {
  lines: Line[];
}

export interface Comparison {
  /** in bytes; undefined when that patch has no such file */
  sizes: { before?: number; after?: number };
  isSame: boolean;
  /** of a JSON file */
  groups?: Group[];
  /** of a text file */
  hunks?: Hunk[];
  /** how many differences there are, also the ones left out of a very long list */
  total: number;
}

/** the comparison, or the HTTP status that failed (0: no answer, -1: a file that cannot be read) */
export type CompareReply = { comparison: Comparison } | { errorStatus: number };
