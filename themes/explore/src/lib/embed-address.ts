// The address of a 3D view on somebody else's page. ?view=model&embed=1 shows only its stage, and a few more words
// say how that looks. The boot script and the embedded page (src/embed) read them, and the sheet that hands out the
// line of HTML writes them. Anybody can write such an address, so a value that is not one of these counts as not said.

import { isPageView, viewPath } from "./view-root.ts";

/** what the words say */
export interface EmbedWords {
  /** without them there is nothing over the stage but the link */
  hasControls: boolean;
  /** "transparent" or a colour, "1b2838"; "" is the stage's own */
  background: string;
  /** it turns slowly until somebody takes hold of it */
  isTurning: boolean;
  /** the language of the texts, "" for the visitor's */
  lang: string;
}

/** the parameters that are ours; all others belong to the view */
const WORDS = ["embed", "controls", "background", "turn", "lang"];

const BACKGROUND = /^(?:transparent|[\da-f]{6})$/;
const LANGUAGE = /^[a-z]{2,3}(?:-[a-z]{2,4})?$/i;

/** whether the address asks for the stage alone */
export const isEmbedAsked = (search: URLSearchParams) => search.get("embed") === "1";

export function readEmbedWords(search: URLSearchParams): EmbedWords {
  const background = (search.get("background") ?? "").replace(/^#/, "").toLowerCase();
  const lang = search.get("lang") ?? "";
  return {
    hasControls: search.get("controls") !== "0",
    background: BACKGROUND.test(background) ? background : "",
    isTurning: search.get("turn") === "1",
    lang: LANGUAGE.test(lang) ? lang : "",
  };
}

/** the address of the full page: the same without our words */
function withoutEmbedWords(address: string) {
  const url = new URL(address);
  for (const word of WORDS) {
    url.searchParams.delete(word);
  }
  return url;
}

/** A link out of a frame can use the live page even when the frame uses its older address. */
export function fullPageOf(address: string) {
  const url = withoutEmbedWords(address);
  if (isPageView(url.searchParams.get("view") || "")) {
    url.pathname = viewPath(url.pathname);
  }
  return url.href;
}

/** the embedded page that shows what the full one at `address` does */
export function embedAddress(address: string, words: Partial<EmbedWords> = {}) {
  const { hasControls = true, background, isTurning, lang } = words;
  const url = withoutEmbedWords(address);
  const said = {
    embed: "1",
    controls: hasControls ? "" : "0",
    background,
    turn: isTurning ? "1" : "",
    lang,
  };
  for (const [word, value] of Object.entries(said)) {
    if (value) {
      url.searchParams.set(word, value);
    }
  }
  return url.href;
}

/** what a frame is on the page around it */
export interface EmbedFrame {
  /** the embedded page */
  address: string;
  /** what it shows, for who cannot see it */
  title: string;
  width: number;
  height: number;
  /** it is never wider than `width` */
  isLimited?: boolean;
}

/** The line of HTML. The frame is as wide as there is room, so it fits a phone, and has its height before anything of
 *  it is loaded, so nothing on the page moves */
export function embedLine({ address, title, width, height, isLimited }: EmbedFrame) {
  const most = commonDivisor(width, height);
  const isClear = new URL(address).searchParams.get("background") === "transparent";
  const style = [
    "width:100%",
    ...(isLimited ? [`max-width:${width}px`] : []),
    `aspect-ratio:${width / most}/${height / most}`,
    "border:0",
    // a browser puts a white or a black sheet under a frame whose scheme is not that of the page around it
    ...(isClear ? ["color-scheme:light"] : []),
  ].join(";");
  return `<iframe src="${inQuotes(address)}" title="${inQuotes(title)}" loading="lazy" allowfullscreen style="${style}"></iframe>`;
}

/** 40 for 640 and 360, which are 16 to 9 */
const commonDivisor = (one: number, other: number): number =>
  other === 0 ? one : commonDivisor(other, one % other);

const ENTITIES: Record<string, string> = { "&": "&amp;", '"': "&quot;", "<": "&lt;", ">": "&gt;" };

/** as the value of an attribute, in the way that people write it by hand */
const inQuotes = (text: string) => text.replace(/[&"<>]/g, (char) => ENTITIES[char]);
