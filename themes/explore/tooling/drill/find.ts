// The picture search (/find) of the drill: it finds pictures that no game has, in the version that does not exist, and
// what it is asked for says how well it is. So the page is seen with an answer, without one, and with nobody there.
import type { DrillPage, Game } from "./game.ts";

/** red and yellow squares, for each of its pictures */
const PICTURE = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAJ0lEQVR42mP4dcLtPzK+ZGOEggnJMwwDA0jVgC4/HAwYTQej6QCIAWnlox92pON8AAAAAElFTkSuQmCC",
  "base64",
);

/** where its pictures are, below a version's folder */
const FOLDER = "paperfold/pictures";
const LANTERN = "paper_lantern.png";
const KITE = "paper_kite.png";
const CRANE = "folded_crane.png";

/** words that nothing fits, and words that find nobody there */
const NOTHING = "nothing at all";
const AWAY = "nobody there";

const JSON_TYPE = { "content-type": "application/json" };

/** an error in the console that belongs to a page: its service is away */
export const isMeantToFail = (url: string) =>
  url.includes(`/find?`) && new URL(url).searchParams.get("q") === AWAY;

/** the small copies of its pictures */
export const isInvented = (path: string) =>
  path.startsWith("/thumb/") && path.includes(`/${FOLDER}/`);

export const inventedPicture = {
  status: 200,
  headers: { "content-type": "image/png" },
  body: PICTURE,
};

/** `size` is that of the picture that was sent, 0 for none */
export function answerFind(asked: URLSearchParams, size: number, games: Game[]) {
  const words = asked.get("q");
  if (words === AWAY) {
    return { status: 404, headers: { "content-type": "text/html" }, body: Buffer.from("away") };
  }

  const isShown = words === null && !asked.has("like");
  if (isShown && size === 0) {
    return { status: 400, headers: JSON_TYPE, body: Buffer.from("{}") };
  }

  const among = games.filter(({ id }) => id === (asked.get("game") ?? id));
  const found = among.flatMap(({ id, version }) => {
    const base = { game: id, version, width: 128, height: 96 };
    return [LANTERN, KITE, CRANE].map((name, place) => ({
      ...base,
      path: `${FOLDER}/${name}`,
      match: isShown && place === 0 ? 0.97 : 0.6,
      ...(place === 0 && {
        same: [`${FOLDER}/copies/${name}`],
        copies: [{ ...base, path: `${FOLDER}/small/${name}`, width: 64, height: 48 }],
      }),
    }));
  });
  const [{ match: _, ...itself }, ...others] = found;
  const answer = asked.has("like")
    ? { asked: itself, found: others }
    : { found: words === NOTHING ? [] : found };
  return { status: 200, headers: JSON_TYPE, body: Buffer.from(JSON.stringify(answer)) };
}

const THIS_IS_IT = ["This is the file", "Copy address", "Show in its folder"];

const asking = (words: string) => `?view=find&q=${encodeURIComponent(words)}`;

/** what has to be on the page in every game */
export const findPages = ({ id, version }: Game): DrillPage[] => [
  { path: "?view=find", pictures: [LANTERN], words: ["All games"] },
  { path: asking("folded paper boat"), pictures: [LANTERN, KITE, CRANE] },
  {
    path: `?view=find&like=${id}/${version}/${FOLDER}/${LANTERN}`,
    pictures: [LANTERN, KITE, CRANE],
  },
  { path: "?view=find", isGiven: true, pictures: [LANTERN, KITE], words: THIS_IS_IT },
  // over the page that is there
  {
    path: "",
    search: "folded paper boat",
    isGiven: true,
    pictures: [LANTERN, KITE],
    words: THIS_IS_IT,
  },
  { path: asking(NOTHING), words: ["Nothing looks like this", "Search all games"] },
  { path: asking(AWAY), words: ["not available right now", "Try again"] },
  { path: "", search: "folded paper boat", words: ["Pictures that look like"] },
];

/** the page of all games, which has no folder */
export const FIND_AT_HOME: DrillPage = {
  path: `/${asking("folded paper boat")}`,
  pictures: [LANTERN, KITE],
};
