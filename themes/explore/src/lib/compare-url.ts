// The address of a file's comparison between two patches (src/extensions/compare), for the pages that
// link to it.

/** the files it can read; the button in the manifest has the same pattern */
export const COMPARABLE =
  /\.(?:json|bin|stringtable|js|css|txt|xml|html|ya?ml|lua|ini|csv|md|png|jpe?g|webp|gif|svg|ogg|wav|webm)$/i;

export interface Comparable {
  /** the file's name in the folder */
  file: string;
  /** the patch it is compared with: "16.23"; the one before when it is left out */
  before?: string;
}

/** where a file of `folder` ("/lol/16.24/game/") is compared; "" for a kind the page cannot read, and
 *  when the visitor turned it off */
export function compareUrl(folder: string, { file, before }: Comparable) {
  if (!COMPARABLE.test(file) || window.CD.disabledExtensions.compare) {
    return "";
  }
  const params = new URLSearchParams({ view: "compare", file, ...(before && { with: before }) });
  return `${folder}?${params}`;
}
