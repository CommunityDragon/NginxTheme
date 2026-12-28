// The search options: the patch, the scope (this folder or the whole patch) and regex.
//
// They change only through setPatch(), setScope() and setRegex() below, which also update the
// option pills, and the other files read them through currentPatch(), currentScope() and
// isRegexOn(). The pills appear twice: under the hero search, and in the nav search's panel,
// which holds a copy (init.ts). In the patch and scope groups, a sliding highlight sits under the
// selected pill. Changing an option doesn't search again by itself: the caller (init.ts) does.
import { $$ } from "../shared/dom.ts";
import { t } from "../shared/edition.ts";
import { heroInput, navInput, searchContext } from "./page-elements.ts";

/** Where the search looks: this folder and its subfolders, or the whole patch. */
export type SearchScope = "folder" | "patch";

let patch = "";
let scope: SearchScope = "folder";
let regex = false;

/** The patch being searched. */
export const currentPatch = () => patch;

/** Where the search looks. */
export const currentScope = () => scope;

/** Whether the query is a regular expression. */
export const isRegexOn = () => regex;

/** Whether the search is limited to the current folder (and the page is inside one). */
export const isFolderScope = () => scope === "folder" && searchContext().dir !== "";

/** Where the search looks, as text: "patch/folder" or just "patch". */
export const scopePath = () => (isFolderScope() ? `${patch}/${searchContext().dir}` : patch);

/** Picks the patch to search. */
export function setPatch(newPatch: string) {
  patch = newPatch;
  for (const button of $$(".search-options__patch [data-patch]")) {
    button.classList.toggle("is-selected", button.dataset.patch === newPatch);
  }
  moveSlidingHighlights();
  updatePlaceholders();
}

/**
 * Picks where the search looks: 'folder' for this folder and its subfolders, 'patch' for the
 * whole patch.
 */
export function setScope(newScope: SearchScope) {
  scope = newScope;
  for (const button of $$(".search-options__scope [data-scope]")) {
    button.classList.toggle("is-selected", button.dataset.scope === newScope);
  }
  moveSlidingHighlights();
  updatePlaceholders();
}

/** Turns regular-expression matching on or off. */
export function setRegex(enabled: boolean) {
  regex = enabled;
  for (const button of $$(".search-options .search-options__regex")) {
    button.classList.toggle("is-selected", enabled);
    button.setAttribute("aria-pressed", enabled);
  }
}

/**
 * Moves each pill group's sliding highlight under its selected pill, through the CSS variables
 * --pill-left (left edge) and --pill-width (width). The class "has-sliding-pill" shows the
 * highlight once it has a position.
 * A group that isn't laid out yet (hidden, so its pill has no width) is skipped.
 */
export function moveSlidingHighlights() {
  for (const group of $$(".search-options__scope,.search-options__patch")) {
    const selected = group.querySelector<HTMLElement>(".is-selected");
    if (!selected?.offsetWidth) {
      continue;
    }
    group.style.setProperty("--pill-left", `${selected.offsetLeft}px`);
    group.style.setProperty("--pill-width", `${selected.offsetWidth}px`);
    group.classList.add("has-sliding-pill");
  }
}

/** Puts the scope in both fields' placeholders: "Search in <folder>" or "Search in <patch>". */
function updatePlaceholders() {
  const scopeName = isFolderScope() ? searchContext().dir.split("/").pop()! : patch;
  const placeholder = t("Search in {0}", scopeName);
  heroInput().placeholder = placeholder;
  navInput().placeholder = placeholder;
}
