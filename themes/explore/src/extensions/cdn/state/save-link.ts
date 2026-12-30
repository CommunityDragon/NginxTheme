// Saves what a link leads to as a file: the browser only opens it when it is on another address.

import { fill, type ThingLink } from "./thing-links.ts";

/** how long the browser has to start the download */
const KEPT_MS = 60_000;

/** "jett-ability-icon-q.png", "lux-splash-art-skin-7.jpg"; `name` is how the thing is written in the link */
export function fileNameOf({ key, link, values }: ThingLink, name: string) {
  const path = fill(link.rest, values);
  const words = [name, ...(path.startsWith(key) ? path : key).split("/")];
  return `${words.filter((word) => /\w/.test(word)).join("-")}.${link.ending}`;
}

/** resolves when the browser has it, and fails when it could not be loaded */
export async function saveLink(url: string, fileName: string) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`${response.status} ${url}`);
  }
  const source = URL.createObjectURL(await response.blob());
  const anchor = document.createElement("a");
  anchor.href = source;
  anchor.download = fileName;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(source), KEPT_MS);
}
