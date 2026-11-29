// The search options: the patch, the scope (this folder or the whole patch) and regex.
//
// Each option is a pill. The pills appear twice: under the hero search, and in the nav search's
// panel, which holds a copy (init.ts). In the patch and scope groups, a sliding highlight sits
// under the selected pill. Every change re-runs the search unless the caller says otherwise.
import { $$ } from "../shared/dom.ts";
import { heroInput, navInput, searchContext } from "./page-elements.ts";
import { isFolderScope, type SearchScope, state } from "./search-state.ts";
import { preloadPatch, scheduleSearch } from "./worker-client.ts";

/**
 * Searches another patch.
 *
 * @param searchNow load the patch and search at once (false while init.ts restores a search)
 */
export function setPatch(patch: string, searchNow = true) {
  state.patch = patch;
  for (const button of $$(".search-options__patch [data-patch]"))
    button.classList.toggle("is-selected", button.dataset.patch === patch);
  moveSlidingHighlights();
  updatePlaceholders();
  if (searchNow) {
    preloadPatch();
    scheduleSearch(0);
  }
}

/**
 * Sets where the search looks: 'folder' for this folder and its subfolders, 'patch' for the
 * whole patch.
 *
 * @param searchNow search again at once
 */
export function setScope(scope: SearchScope, searchNow = true) {
  state.scope = scope;
  for (const button of $$(".search-options__scope [data-scope]"))
    button.classList.toggle("is-selected", button.dataset.scope === scope);
  moveSlidingHighlights();
  updatePlaceholders();
  if (searchNow) scheduleSearch(0);
}

/**
 * Turns regular-expression matching on or off.
 *
 * @param searchNow search again at once
 */
export function setRegex(enabled: boolean, searchNow = true) {
  state.regex = enabled;
  for (const button of $$(".search-options .search-options__regex")) {
    button.classList.toggle("is-selected", enabled);
    button.setAttribute("aria-pressed", enabled);
  }
  if (searchNow) scheduleSearch(0);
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
    if (!selected?.offsetWidth) continue;
    group.style.setProperty("--pill-left", `${selected.offsetLeft}px`);
    group.style.setProperty("--pill-width", `${selected.offsetWidth}px`);
    group.classList.add("has-sliding-pill");
  }
}

/** Puts the scope in both fields' placeholders: "Search in <folder>" or "Search in <patch>". */
function updatePlaceholders() {
  const scopeName = isFolderScope() ? searchContext.dir.split("/").pop() : state.patch;
  const placeholder = `Search in ${scopeName}`;
  heroInput.placeholder = placeholder;
  navInput.placeholder = placeholder;
}
