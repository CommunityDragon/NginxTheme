// The address of the Extensions page (src/extensions/store), for the pages that link to it.

import { viewPath } from "./view-root.ts";

/** the Extensions page, in the folder that is open, so leaving it leads back there; "" when the
 *  visitor turned it off */
export function extensionsUrl() {
  const { CD } = window;
  if (CD.disabledExtensions.store) {
    return "";
  }
  return `${CD.gameRoot ? viewPath(CD.pathname) : "/lol/"}?view=extensions`;
}
