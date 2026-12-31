// What a drill is made of: a version of a game that does not exist, with things in it that nobody knows. It is a copy
// of the newest one in which some files say something else, so it is as large and as odd as the real ones.

/** an entry of a file */
export type Thing = Record<string, unknown>;

/** a file of the server as the drill changes it on its way to the page: JSON, or the text of a page */
export interface Change {
  /** the address it is asked for at, with the invented names in it */
  path: RegExp;
  // each file has another shape, and nothing checks what comes from a server
  // biome-ignore lint/suspicious/noExplicitAny: see above
  change: (file: any) => unknown;
}

/** a page to open, and what has to be on it */
export interface DrillPage {
  /** below the version's folder: "?view=numbers&champion=vexora" */
  path: string;
  /** names that have to be there with a picture beside them */
  pictures?: string[];
  /** names that have to be there */
  words?: string[];
  /** a picker that has to offer them, which only shows them when it is open: names in it */
  choices?: string[];
  /** typed into the search over all pages before anything is looked for */
  search?: string;
  /** a picture is pasted before anything is looked for */
  isGiven?: boolean;
}

export interface Game {
  /** its folder: "val" */
  id: string;
  /** the version nobody has: "14.01.00.7000001" */
  version: string;
  /** addresses with an invented name in them, and which real file answers: the version, the things' twins */
  moves: [from: RegExp, to: string][];
  changes: Change[];
  pages: DrillPage[];
  /** ids as the files write them: a page that shows one of these has no name for it */
  raw: string[];
}

const IDS = ["id", "key", "alias", "apiName"];

/** a new thing that is like a real one but for what `changes` says */
export function twinOf(things: Thing[], id: string | number, changes: Thing): Thing {
  const real = things.find((thing) => IDS.some((name) => thing[name] === id));
  if (!real) {
    throw new Error(`the drill copies ${id}, which is gone: take another one`);
  }
  return { ...structuredClone(real), ...changes };
}

/** a file with a list, and what is new in it: { champions: [ … ] } */
export const added = (
  path: RegExp,
  list: string,
  twins: [id: string | number, changes: Thing][],
): Change => ({
  path,
  change: (file) => ({
    ...file,
    [list]: [...file[list], ...twins.map(([id, changes]) => twinOf(file[list], id, changes))],
  }),
});

const inPattern = (version: string) => version.replaceAll(".", "\\.");

/** the finished files of a version, which is the latest one too: "/tft/20.1/cdragon/items/en_us.json" for "items" */
export const filesOf = (game: string, version: string) => (kind: string) =>
  new RegExp(`^/${game}/(?:latest|${inPattern(version)})/cdragon/${kind}/\\w+\\.json$`);

/** what a patch brought and what it changed, in lists of a kind each */
interface Patch {
  /** the real patch that it has everything else from */
  like: string;
  fresh: { kind: string; list: Thing[] }[];
  changed: { kind: string; entries: Thing[] }[];
}

/** the files of the changes that a real patch answers for: its page, its changed files, and the words of its languages */
export const patchMoves = (game: string, version: string, like: string): Game["moves"] => [
  [
    new RegExp(`^/changes/${game}/${inPattern(version)}(?=\\.(json|files\\.txt)$)`),
    `/changes/${game}/${like}`,
  ],
  [new RegExp(`^/changes/${game}/words/${inPattern(version)}/`), `/changes/${game}/words/${like}/`],
];

/** the version where the site looks for versions, and in the list of changes with a page of its own */
export function versionAdded(
  game: string,
  version: string,
  { like, fresh, changed }: Patch,
): Change[] {
  const counted = (kinds: Record<string, number>, more: [string, number][]) => ({
    ...kinds,
    ...Object.fromEntries(more.map(([kind, count]) => [kind, (kinds[kind] ?? 0) + count])),
  });
  return [
    {
      path: new RegExp(`^/json/${game}/$`),
      change: (folders: Thing[]) => [
        ...folders,
        { name: version, type: "directory", mtime: new Date().toUTCString() },
      ],
    },
    {
      path: new RegExp(`^/changes/${game}/index\\.json$`),
      change: (patches) => {
        const real = patches.find(({ patch }: Thing) => patch === like);
        const newest = patches.findIndex(({ patch }: Thing) => patch !== "pbe");
        return patches.toSpliced(newest, 0, {
          ...real,
          patch: version,
          new: counted(
            real.new,
            fresh.map(({ kind, list }) => [kind, list.length]),
          ),
          changed: counted(
            real.changed,
            changed.map(({ kind, entries }) => [kind, entries.length]),
          ),
        });
      },
    },
    {
      path: new RegExp(`^/changes/${game}/${inPattern(version)}\\.json$`),
      change: (patch) => ({
        ...patch,
        patch: version,
        previous: like,
        new: withKinds(patch.new, "list", fresh),
        numbers: withKinds(patch.numbers, "entries", changed),
      }),
    },
  ];
}

type Kind<Name extends string> = { kind: string } & Record<Name, Thing[]>;

/** more of the kinds that are there, and the kinds that are not */
function withKinds<Name extends string>(kinds: Kind<Name>[], name: Name, more: Kind<Name>[]) {
  const known = kinds.map((one) => {
    const fresh = more.find(({ kind }) => kind === one.kind);
    return fresh ? { ...one, [name]: [...fresh[name], ...one[name]] } : one;
  });
  return [...known, ...more.filter(({ kind }) => !kinds.some((one) => one.kind === kind))];
}

/** the history of an invented thing ("cards/19pl001") is that of a real one */
export const historyMove = (place: string, like: string): Game["moves"][number] => [
  new RegExp(`(?<=/(?:history|words-of/\\w+)/)${place}(?=\\.json$|$)`),
  like,
];

/** and the version did something to it */
export const historyAdded = (game: string, version: string, place: string): Change => ({
  path: new RegExp(`^/changes/${game}/history/${place}\\.json$`),
  change: (moments: Thing[]) => [
    {
      patch: version,
      parts: [
        {
          slot: "omen",
          name: { en: "Drizzle" },
          changes: [{ what: "value.foldTime", from: [3], to: [4] }],
        },
      ],
    },
    ...moments,
  ],
});

/** what a page says about that */
export const CHANGED_WORDS = ["Drizzle", "Fold time"];

/** something in the changes of a patch */
export const inChanges = (id: number, name: string, picture: string) => ({
  id,
  key: `Drill${id}`,
  name: { en: name },
  picture,
});
