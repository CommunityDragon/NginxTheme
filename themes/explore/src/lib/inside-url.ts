// The address of the search inside files (src/extensions/inside), for the pages that link to it.

/** the patches it can search */
export const SEARCHABLE = /^(?:(?:lol|tft)\/(?:latest|pbe)|(?:val|2xko|lor)\/latest)$/;

/** the address that looks for `text` inside a patch's files ("lol/latest"); "" when the patch
 *  cannot be searched or the visitor turned the search off */
export function insideUrl(patch: string, text = "") {
  if (!SEARCHABLE.test(patch) || window.CD.disabledExtensions.inside) {
    return "";
  }
  const query = text.trim() ? `&q=${encodeURIComponent(text.trim())}` : "";
  return `/${patch}/?view=inside${query}`;
}
