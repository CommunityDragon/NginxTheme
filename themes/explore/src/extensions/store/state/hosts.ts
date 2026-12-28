// Where the added extensions' files are, and where people send in their own: the two addresses to
// change, and nowhere else.

/** The host of the registry and of every extension's code: a host of its own, so nothing on it can
 *  reach the site's cookies or storage. VITE_EXTENSIONS_HOST at build time names another one, to try
 *  a local copy (http://127.0.0.1:<port>) */
export const EXTENSIONS_HOST: string =
  import.meta.env.VITE_EXTENSIONS_HOST || "https://ext.communitydragon.org";

/** Where someone who wrote an extension can send it in. Empty: the page does not say that it is
 *  possible */
export const SUBMIT_URL: string = "";
