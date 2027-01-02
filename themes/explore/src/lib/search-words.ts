// The palette already needs the lists of names. A page with a filter asks for one only on the first search.

import { effect, type ReadonlySignal, signal } from "@preact/signals";
import { fold, isInNickname } from "./name-fit.ts";
import { addressWords, pageAddress } from "./page-address.ts";
import { askService } from "./service.ts";

interface Named {
  kind: string;
  key: string;
  name: string;
  search?: string[];
}

/** League keeps the extra spellings of abilities and augments beside the smaller list. */
export async function readNameList<Row extends Named>(url: string, ended: AbortSignal) {
  const { names, moreSearch } = await askService<{ names: Row[]; moreSearch?: boolean }>(
    url,
    ended,
  );
  if (moreSearch) {
    type Words = Record<string, Record<string, string[]>>;
    const extra = await askService<Words>(url.replace("/names/", "/names/search/"), ended).catch(
      () => undefined,
    );
    for (const entry of names) {
      entry.search ??= extra?.[entry.kind]?.[entry.name];
    }
  }
  return names;
}

export interface WordSource {
  version: string;
  locale: string | ReadonlySignal<string>;
  folder?: string;
}

interface Options extends WordSource {
  text: ReadonlySignal<string>;
}

const place = (kind: string, key: string) => `${kind}/${key.toLowerCase()}`;

/** Find a move or ability under the fighter, agent or champion in its list. */
export function indexWords(names: Named[]) {
  const index = new Map<string, string[]>();
  for (const { kind, key, search } of names) {
    if (!search?.length) {
      continue;
    }
    const [first, second] = key.split("/");
    let owner = kind;
    if (kind === "move") {
      owner = "fighter";
    } else if (kind === "ability") {
      owner = second ? "agent" : "champion";
    }
    const id = place(owner, first);
    const words = index.get(id) ?? [];
    words.push(...search.map((word) => fold(word).text));
    index.set(id, words);
  }
  return index;
}

/** Missing files and older patches leave the usual filter working. */
export function createSearchWords(options: Options, ended: AbortSignal) {
  const { version, locale, text, folder = "names" } = options;
  const index = signal(new Map<string, string[]>());
  let requested = "";

  const stop = effect(() => {
    const language = typeof locale === "string" ? locale : locale.value;
    const hasItems = version.startsWith("lol/") && folder === "names";
    if (!hasItems && language !== "zh_cn" && language !== "zh_tw") {
      return;
    }
    if (text.value.trim() === "" || requested === language) {
      return;
    }

    requested = language;
    const url = `/${version}/cdragon/${folder}/${language}.json`;
    readNameList<Named>(url, ended).then(
      (names) => {
        if (requested === language && !ended.aborted) {
          index.value = indexWords(names);
        }
      },
      () => {
        if (requested === language) {
          requested = "";
        }
      },
    );
  });
  ended.addEventListener("abort", stop, { once: true });
  return (kind: string, key: string | number) => index.value.get(place(kind, String(key)));
}

/** In a list the other filters still apply, whichever spelling matched. */
export function hasSearchWord(aliases: string[] | undefined, word: string) {
  const asked = word.replace(/\s/g, "");
  return asked !== "" && aliases?.some((alias) => isInNickname(alias, asked)) === true;
}

/** Keep the filter when a link to a list is copied or opened with Back. */
export function createSearchFilter(ended: AbortSignal) {
  const filter = signal(queryInAddress());
  const stop = effect(() => {
    const query = filter.value;
    if (query === queryInAddress()) {
      return;
    }
    const url = new URL(pageAddress.now().search, location.origin);
    if (query) {
      url.searchParams.set("q", query);
    } else {
      url.searchParams.delete("q");
    }
    pageAddress.write(url.search);
  });
  ended.addEventListener("abort", stop, { once: true });
  return filter;
}

export const queryInAddress = () => addressWords().get("q") ?? "";

export const withQuery = (url: string, text: string) =>
  text === "" ? url : `${url}&q=${encodeURIComponent(text)}`;
