// All pictures of one kind as one zip, made by the server under /zip/<game>/<version>/pictures/.
import { signal } from "@preact/signals";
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
  /** the server's name of each zip, and the word for it */
  zips: Record<string, PictureWord>;
}

const NOT_FOUND = 404;

/** a zip's address in a version's folder ("/lol/latest/"); its list has the names in `locale` */
export const pictureZip = (folder: string, zip: string, locale: string) =>
  `${serviceUrl("zip", `${folder}pictures/${zip}.zip`)}?lang=${locale}`;

/** how large the zips are: undefined until it is known, 0 for one that the version does not have */
export function createZipSizes(folder: string) {
  const sizes = signal<Record<string, number | undefined>>({});
  const gone = new AbortController();
  let isAsked = false;

  /** asks for one after the other: the server looks at every file for it */
  async function load(zips: string[]) {
    if (isAsked) {
      return;
    }
    isAsked = true;
    for (const zip of zips) {
      const address = `${serviceUrl("zip", `${folder}pictures/${zip}.json`)}?only=size`;
      try {
        const { bytes } = await askService<{ bytes: number }>(address, gone.signal);
        sizes.value = { ...sizes.value, [zip]: bytes };
      } catch (error) {
        if (gone.signal.aborted) {
          return;
        }
        if (error instanceof ServiceError && error.status === NOT_FOUND) {
          sizes.value = { ...sizes.value, [zip]: 0 };
        }
        // any other: the zip can be there, only its size is not known
      }
    }
  }

  return { sizes, load, stop: () => gone.abort() };
}
