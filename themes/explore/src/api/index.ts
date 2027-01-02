// What an extension imports from the site: the API's types (types.ts), what its code is made with (defineExtension,
// definePage, definePreview), the site's
// own strings (t, tn: the shared dictionaries, for the words every page uses) and the services and
// hooks extensions share (lib/events.ts). An extension imports this, lib/ and components/, and
// nothing else of core (tooling/imports.ts).

export { defineExtension, definePage, definePreview } from "../core/ext/runtime";
export { t, tn } from "../core/i18n";
export { patchRoot, type Route } from "../core/route";

export {
  defineService,
  FIND_PICTURE,
  LIST_ROWS,
  NAV_OPEN_HOOK,
  NOT_FOUND_CLOSEST,
  type Service,
} from "../lib/events";

export type * from "./types";
