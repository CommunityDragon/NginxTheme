// A folder as one zip file, made by the server under /zip/.

import { serviceUrl } from "./service-url.ts";

/** a folder's zip ("/lol/latest/game/maps/" is "/zip/lol/latest/game/maps.zip"), and with .json what
 *  is in it; "" for a page that is not a folder of a patch */
export function zipUrl(folder: string, ending: "zip" | "json" = "zip") {
  return /^\/\w+\/[^/]+\/./.test(folder)
    ? serviceUrl("zip", `${folder.replace(/\/$/, "")}.${ending}`)
    : "";
}
