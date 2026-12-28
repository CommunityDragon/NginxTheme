// How each kind of file is compared and shown.
import type { Kind } from "../../../workers/compare/protocol";

const TEXTS = /\.(?:js|css|txt|xml|html|ya?ml|lua|ini|csv|md)$/i;
const PICTURES = /\.(?:png|jpe?g|webp|gif|svg)$/i;
const SOUNDS = /\.(?:ogg|wav)$/i;
const VIDEOS = /\.webm$/i;
/** the game's own formats, which have a readable copy next to them: "ahri.bin.json" */
const WITH_JSON = /\.(?:bin|stringtable)$/i;

/** the file that is read for this one */
export const readableOf = (file: string) => (WITH_JSON.test(file) ? `${file}.json` : file);

/** what the worker makes of a file */
export function kindOf(file: string): Kind {
  if (/\.json$/i.test(file)) {
    return "json";
  }
  return TEXTS.test(file) ? "text" : "bytes";
}

export type Media = "picture" | "sound" | "video";

/** what a browser shows or plays itself; undefined for any other file */
export function mediaOf(file: string): Media | undefined {
  if (PICTURES.test(file)) {
    return "picture";
  }
  if (SOUNDS.test(file)) {
    return "sound";
  }
  return VIDEOS.test(file) ? "video" : undefined;
}
