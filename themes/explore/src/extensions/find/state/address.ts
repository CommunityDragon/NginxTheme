// What the page's address says: ?view=find&q=red+potion, or &like=lol/latest/game/x.png for pictures like one of ours,
// and &game=tft when it is another game than the folder's ("all" for all of them). A picture that somebody gives is
// never in it.
import { inQuery, ourPicture } from "../../../lib/find-url.ts";

/** what is asked; a given picture is only known by its number in this tab (given.ts) */
export type Question =
  | { kind: "none" }
  | { kind: "words"; words: string }
  | { kind: "like"; like: string }
  | { kind: "given"; id: number };

/** a question, and the game it is about: "" for all */
export interface Asked {
  question: Question;
  game: string;
}

/** as many letters as the service takes */
const MOST_LETTERS = 512;
/** &game= for all games */
const ALL = "all";

/** one line, without what nobody can type */
export const cleanWords = (text: string) =>
  [...text.replaceAll(/[\p{Cc}\p{Cs}\s]+/gu, " ").trim()].slice(0, MOST_LETTERS).join("").trim();

/** `games` are those there are, `folderGame` is the one the page's folder is of, "" on the home page */
export function readAddress(search: string, games: string[], folderGame: string): Asked {
  const params = new URLSearchParams(search);
  const game = params.get("game") ?? folderGame;
  return {
    question: questionIn(params),
    game: game === ALL ? "" : (games.find((one) => one === game) ?? folderGame),
  };
}

function questionIn(params: URLSearchParams): Question {
  const like = ourPicture(params.get("like") ?? "");
  if (like) {
    return { kind: "like", like };
  }
  const words = cleanWords(params.get("q") ?? "");
  return words ? { kind: "words", words } : { kind: "none" };
}

/** the address on the page's folder, without the site */
export function writeAddress({ question, game }: Asked, folderGame: string) {
  const parts = ["?view=find"];
  if (question.kind === "words") {
    parts.push(`q=${encodeURIComponent(question.words)}`);
  }
  if (question.kind === "like") {
    parts.push(`like=${inQuery(question.like)}`);
  }
  if (game !== folderGame) {
    parts.push(`game=${game || ALL}`);
  }
  return parts.join("&");
}

/** whether two questions are the same */
export const isSame = (one: Question, other: Question) =>
  JSON.stringify(one) === JSON.stringify(other);
