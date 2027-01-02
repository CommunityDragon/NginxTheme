// The places and the triggers: the parts of core's markup an extension may use, by name. The
// build compiles every manifest against these tables (compile.ts) and checks it
// (tooling/extensions/manifest-check.ts); the runtime puts things in the places (places.ts) and
// handles the triggers (runtime.ts). Plain data, so the build's tooling imports it too.
// src/extensions/README.md#where-an-extension-can-put-things says what each place is for.
import type { OwnedPlace, StackPlace, Start, TriggerName } from "../../api/types.ts";

/** one place: its element and the rules for what goes there */
export interface PlaceSpec<Kind extends "stack" | "owned" = "stack" | "owned"> {
  /** the element, a selector: a stack place's boxes go into it (or after it, `after`); an owned
   *  place is the element itself */
  at: string;
  /** "stack": boxes from any number of extensions, in their manifests' order; "owned": one
   *  extension's */
  kind: Kind;
  /** the boxes go after the element, as its next siblings */
  after?: true;
  /** the boxes go at the start of the element, before core's own nodes in it */
  first?: true;
  /** the classes every box gets */
  box?: string;
  /** some pages do not have it: what an extension puts there is then not shown, and nobody is told */
  optional?: true;
  /** Only for what runs for a while: in the sheet of a page of an extension (contributes.routes) while that is open,
   *  or in the details panel for the preview of one */
  for?: "page" | "preview";
  /** what core put in an owned place is not put back when its owner turns off */
  keep?: false;
  /** names nothing of the page's own markup: an extension a visitor added may use it too
   *  (src/extensions/store) */
  public?: true;
  /** when the place is in the page: using it starts an extension then, unless its manifest says
   *  when (start) */
  start?: Start[];
}

/** the side column: wide screens only, on folder pages */
const WIDE_FOLDER: Start[] = [{ when: { page: "dir", minWidth: 1241 }, at: "idle" }];
/** a listing with rows */
const ROWS: Start[] = [{ when: { rows: true } }];

export const PLACES: { [P in StackPlace]: PlaceSpec<"stack"> } & {
  [P in OwnedPlace]: PlaceSpec<"owned">;
} = {
  land: {
    at: "#land",
    kind: "owned",
    start: [{ when: { page: "home" } }, { when: { root: true } }],
  },
  "side.panel": { at: "#sidex", kind: "owned", start: WIDE_FOLDER },
  side: { at: "#side", kind: "stack", public: true, start: WIDE_FOLDER },
  // core/tear.ts
  view: { at: "#view", kind: "stack", for: "page" },
  "view.bar": { at: "#tearTools", kind: "stack", for: "page" },
  "view.side": { at: "#viewSide", kind: "stack", for: "page" },
  "view.details": { at: "#viewDetails", kind: "stack", for: "page" },
  "view.actions": {
    at: "#center>.pathbar",
    kind: "stack",
    box: "pathbar__actions",
    public: true,
  },
  details: { at: "#details", kind: "owned", start: [{ when: { page: "dir" } }] },
  "details.top": { at: "#dw", kind: "stack", public: true },
  // core/ext/previews.ts; the details extension makes it
  preview: { at: "#preview", kind: "stack", for: "preview" },
  list: { at: "#list>tbody", kind: "owned", keep: false, start: ROWS },
  "list.body": { at: "#list>tbody", kind: "stack", after: true, start: ROWS },
  "list.after": { at: "#list", kind: "stack", after: true },
  nav: { at: "#nav", kind: "owned" },
  "nav.after": { at: "#no", kind: "stack", after: true },
  // the buttons of the nav's right end, the footer's brand column and the donation notice
  "nav.actions": { at: "#nav>.wrap", kind: "stack", public: true },
  "footer.actions": { at: ".site-footer__buttons", kind: "stack", public: true, first: true },
  "notice.actions": {
    at: ".notice__actions",
    kind: "stack",
    public: true,
    first: true,
    // the Chinese pages have no notice
    optional: true,
  },
  "patch.recent": { at: "#ppRecent", kind: "owned" },
  "nf.path": {
    at: "#nfPath",
    kind: "owned",
    start: [{ when: { page: "nf", exists: "#nfPath" } }],
  },
  overlay: { at: "body", kind: "stack" },
};

/** one trigger: a button of core's markup */
export interface TriggerSpec {
  /** the button, a selector */
  at: string;
  /** the pointer over it: fetch the extension's code, or start it */
  hover?: "prefetch" | "start";
  /** focus inside it: fetch the extension's code, or start it */
  focus?: "prefetch" | "start";
}

export const TRIGGERS: Record<TriggerName, TriggerSpec> = {
  /** the search buttons: hero, nav, 404 page */
  "search.button": { at: "[data-search]", hover: "prefetch", focus: "start" },
  /** the gear button in the nav (the phone menu's Settings clicks it too) */
  "settings.button": { at: '[data-set=""]', hover: "prefetch" },
  /** the Games / Projects / Links menu buttons: until the extension starts (or when it is off)
   *  they open plain native popovers, so a click always works */
  "nav.menu": { at: "#nav [popovertarget]", hover: "start" },
  /** what opens the Tools sheet: the nav's button, the phone menu's and the one on a version's folder. Each is a link
   *  to the game's home page, for when the extension is off */
  "library.button": { at: '[data-opens="library"]', hover: "prefetch" },
  /** what can be done with a folder, when that is more than two things (boot/crumbs.ts) */
  "folder.button": { at: '[data-opens="folder"]', hover: "prefetch" },
  /** the listing's column heads: nginx's plain sort links until the extension starts */
  "list.sort": { at: "#list thead a", hover: "prefetch" },
  /** the list / grid toggle */
  "list.view": { at: "[data-view]" },
  /** the patch crumb, which opens the patch popover */
  "patch.menu": { at: ".crumbs .patch" },
  /** the Embed buttons of the 3D views (components/EmbedChip.tsx) */
  "embed.button": { at: "[data-embed]", hover: "prefetch" },
};
