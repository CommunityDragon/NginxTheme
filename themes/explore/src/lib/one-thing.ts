// Everything about single things, from the short links (cdn.communitydragon.org/<game>/<version>/<kind>/<key>/data):
// the page about one thing does not have to wait for the file with all of them (lib/file-library).
import { ServiceError } from "./service.ts";
import { cdnHost } from "./short-links-url.ts";

/** then the file with all things is the faster way */
const PATIENCE_MS = 5000;

interface Asked {
  /** "val/latest" */
  version: string;
  /** the kind as the links say it: "skin" */
  word: string;
  /** what the links know the things by */
  keys: string[];
  /** the last word of the link: League's "data" is what the client says, and "numbers" what our files say */
  part?: "data" | "numbers";
  /** the language of their texts, for those that have some */
  locale?: string;
}

/** the things as the finished files have them; undefined when one of them is not to be had */
export async function askForThings<T>(
  { version, word, keys, part = "data", locale }: Asked,
  ended: AbortSignal,
): Promise<T[] | undefined> {
  const signal = AbortSignal.any([ended, AbortSignal.timeout(PATIENCE_MS)]);
  // League's links have no game in front
  const start = version.replace(/^lol\//, "");
  const end = locale ? `${part}?lang=${locale}` : part;
  const ask = async (key: string) => {
    const place = `${start}/${word}/${encodeURIComponent(key)}`;
    const response = await fetch(`${cdnHost()}/${place}/${end}`, { signal });
    if (!response.ok) {
      throw new ServiceError(response.status);
    }
    return (await response.json()) as T;
  };

  try {
    return await Promise.all(keys.map(ask));
  } catch {
    return undefined;
  }
}
