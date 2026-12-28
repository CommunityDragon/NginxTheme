// The address of the Extensions page (src/extensions/store), for the pages that link to it.

/** the Extensions page, in the folder that is open, so leaving it leads back there; "" when the
 *  visitor turned it off */
export function extensionsUrl() {
  const { CD } = window;
  if (CD.disabledExtensions.store) {
    return "";
  }
  return `${CD.gameRoot ? CD.pathname : "/lol/latest/"}?view=extensions`;
}
