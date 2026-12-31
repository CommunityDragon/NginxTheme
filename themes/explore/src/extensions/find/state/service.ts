// The service that finds pictures, on this site under /find: by a picture, by words, or by one of ours.
import { fetchWatched } from "../../../lib/fetch-watched.ts";
import { inQuery } from "../../../lib/find-url.ts";

/** a picture of ours */
export interface OurPicture {
  game: string;
  version: string;
  /** below the version's folder */
  path: string;
}

interface PictureWithPlaces extends OurPicture {
  width: number;
  height: number;
  /** where the same file is too */
  same?: string[];
}

export interface FoundPicture extends PictureWithPlaces {
  /** how much it is like what was asked, 0 to 1; none for the picture that was asked about */
  match?: number;
  /** the picture in other sizes and formats */
  copies?: PictureWithPlaces[];
}

/** why there is no answer: too many are asking, the picture cannot be read, it is not one of ours (any more), or
 *  nobody answers */
export type Trouble = "busy" | "unreadable" | "gone" | "away";

export class FindError extends Error {
  declare trouble: Trouble;
  constructor(trouble: Trouble) {
    super(`find: ${trouble}`);
    this.trouble = trouble;
  }
}

/** For a picture that somebody gives, from here on it is the same file. Words and pictures of ours never get that far:
 *  what they find is only alike */
export const SAME_FILE = 0.88;

/** as many as the page can show, and one that stands first */
const MOST = 49;

const BAD_QUESTION = 400;
const NOT_FOUND = 404;
const TOO_LARGE = 413;
const TOO_OFTEN = 429;
const BUSY = 503;

/** what is asked, as the service writes it */
export type Query = { words: string } | { like: string } | { picture: Blob };

/** `game` is "" for all. When one of ours is asked about, it stands first */
export async function find(query: Query, game: string, signal: AbortSignal) {
  const isPicture = "picture" in query;
  const response = await fetchWatched(addressOf(query, game), {
    signal,
    ...(isPicture && { method: "POST", body: query.picture }),
  });
  // where there is no service, a page of the site answers
  if (!response.headers.get("content-type")?.includes("json") && response.status !== BUSY) {
    throw new FindError("away");
  }
  if (!response.ok) {
    throw new FindError(troubleOf(response.status, isPicture));
  }
  const answer = (await response.json()) as { asked?: FoundPicture; found?: unknown };
  const found = Array.isArray(answer.found) ? (answer.found as FoundPicture[]) : [];
  return answer.asked ? [answer.asked, ...found] : found;
}

function addressOf(query: Query, game: string) {
  const parts = [`limit=${MOST}`];
  if (game) {
    parts.push(`game=${game}`);
  }
  if ("words" in query) {
    parts.push(`q=${encodeURIComponent(query.words)}`);
  }
  if ("like" in query) {
    parts.push(`like=${inQuery(query.like)}`);
  }
  return `/find?${parts.join("&")}`;
}

function troubleOf(status: number, isPicture: boolean): Trouble {
  if (status === TOO_OFTEN || status === BUSY) {
    return "busy";
  }
  if (isPicture && (status === BAD_QUESTION || status === TOO_LARGE)) {
    return "unreadable";
  }
  return status === NOT_FOUND ? "gone" : "away";
}
