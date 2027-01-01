// All pictures of one kind as one zip, made by the server under /zip/<game>/<version>/pictures/.
import { type ReadonlySignal, signal } from "@preact/signals";
import { askService, ServiceError } from "./service.ts";
import { serviceUrl } from "./service-url.ts";

/** what the pictures of a thing show, when it has more than one kind (en.json's pictures.*) */
export type PictureWord =
  | "abilities"
  | "centered"
  | "chromas"
  | "collectible"
  | "colours"
  | "icons"
  | "iconsLarge"
  | "loading"
  | "minimaps"
  | "others"
  | "pictures"
  | "portraits"
  | "small"
  | "splashes"
  | "tiles"
  | "wide";

/** the zips of champions, of items and so on */
export interface PictureGroup {
  title: string;
  /** the list of the view that shows these things */
  kind?: string;
  /** the server's name of each zip, and the word for it */
  zips: Record<string, PictureWord>;
}

/** the pictures of a few things: their ids, "103001,103002" */
export interface ShownPictures extends Pick<PictureGroup, "zips"> {
  ids: string;
  count: number;
}

/** a list, and the page of one of its things (lib/list-state) */
interface ListOrPage {
  shown: ReadonlySignal<{ kind: string; thing: { id: string } } | undefined>;
  found: ReadonlySignal<{ kind: string; thing: { id: string } }[]>;
  isFiltered: ReadonlySignal<boolean>;
}

const NOT_FOUND = 404;

/** servers take no longer addresses */
const MOST_LETTERS = 6000;

/** what the zips of a kind have of the things that a list is narrowed down to. Undefined for a kind without
 *  pictures, and for more things than an address can name */
export function shownPictures(groups: PictureGroup[], kind: string, things: { id: string }[]) {
  const zips = groups.find((group) => group.kind === kind)?.zips;
  const ids = things.map(({ id }) => id).join();
  return zips && ids !== "" && ids.length <= MOST_LETTERS
    ? { zips, ids, count: things.length }
    : undefined;
}

/** the pictures of a list that is narrowed down; an id finds things of other lists as well */
export function picturesOfList(groups: PictureGroup[], { found, isFiltered }: ListOrPage) {
  const listed = isFiltered.value ? found.value : [];
  const kind = listed[0]?.kind ?? "";
  return shownPictures(
    groups,
    kind,
    listed.flatMap((one) => (one.kind === kind ? [one.thing] : [])),
  );
}

/** those of the thing whose page shows */
export const picturesOfThing = (groups: PictureGroup[], { shown }: ListOrPage) =>
  shown.value && shownPictures(groups, shown.value.kind, [shown.value.thing]);

const addressOf = (folder: string, file: string, query: string, ids = "") =>
  `${serviceUrl("zip", `${folder}pictures/${file}`)}?${query}${ids && `&ids=${ids}`}`;

/** a zip's address in a version's folder ("/lol/latest/"); its list has the names in `locale` */
export const pictureZip = (folder: string, zip: string, locale: string, ids?: string) =>
  addressOf(folder, `${zip}.zip`, `lang=${locale}`, ids);

/** what the size of a zip is kept under */
export const sizeKey = (zip: string, ids = "") => `${zip}:${ids}`;

/** how large the zips are: undefined until it is known, 0 for one that the version does not have */
export function createZipSizes(folder: string) {
  const sizes = signal<Record<string, number | undefined>>({});
  const gone = new AbortController();
  const asked = new Set<string>();
  let last = Promise.resolve();

  async function loadOne(zip: string, ids?: string) {
    const key = sizeKey(zip, ids);
    if (asked.has(key) || gone.signal.aborted) {
      return;
    }
    asked.add(key);
    try {
      const address = addressOf(folder, `${zip}.json`, "only=size", ids);
      const { bytes } = await askService<{ bytes: number }>(address, gone.signal);
      sizes.value = { ...sizes.value, [key]: bytes };
    } catch (error) {
      if (error instanceof ServiceError && error.status === NOT_FOUND) {
        sizes.value = { ...sizes.value, [key]: 0 };
      }
      // any other: the zip can be there, only its size is not known
    }
  }

  /** asks for one after the other: the server looks at every file for it */
  function load(zips: string[], ids?: string) {
    for (const zip of zips) {
      last = last.then(() => loadOne(zip, ids));
    }
    return last;
  }

  return { sizes, load, stop: () => gone.abort() };
}
