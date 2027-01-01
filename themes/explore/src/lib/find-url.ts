// The addresses of the search for a picture (src/extensions/find), for the pages that link to it.

import { viewRoot } from "./view-root.ts";

/** what it knows by its ending */
const PICTURE = /\.(?:png|jpe?g|webp|gif|avif)$/i;
/** a folder of a version */
const PATCH = /^(?:latest|pbe|\d+(?:\.\d+)+)$/;
/** no file has one of these in its name */
const NEVER = /[\\\p{Cc}]/u;
/** longer than the path of any file */
const LONGEST = 1000;

/** an address has slashes after its question mark as they are */
export const inQuery = (text: string) => encodeURIComponent(text).replaceAll("%2F", "/");

const isOff = () => Boolean(window.CD.disabledExtensions.find);

/** the search in a patch's folder ("lol/latest"), for some words; "" when the visitor turned it off */
export function findUrl(patch: string, words = "") {
  const question = words.trim() ? `&q=${encodeURIComponent(words.trim())}` : "";
  return isOff() ? "" : `${viewRoot(patch)}?view=find${question}`;
}

/** one of our pictures as the search calls it ("lol/latest/game/x.png"), "" for any other text */
export function ourPicture(text: string) {
  const [game, patch = "", ...folders] = text.split("/");
  const isFile =
    folders.length > 0 && folders.every((part) => part !== "" && !part.startsWith("."));
  const isOurs = /^\w+$/.test(game) && PATCH.test(patch) && isFile && PICTURE.test(text);
  return isOurs && text.length <= LONGEST && !NEVER.test(text) ? text : "";
}

/** the search for pictures like one of ours ("/lol/latest/game/x.png"), "" where there is none */
export function similarUrl(href: string) {
  const [file] = href.split(/[?#]/);
  const like = ourPicture(decoded(file).replace(/^\//, ""));
  const [game, patch] = like.split("/");
  return like && !isOff() ? `${viewRoot(`${game}/${patch}`)}?view=find&like=${inQuery(like)}` : "";
}

function decoded(text: string) {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
}
