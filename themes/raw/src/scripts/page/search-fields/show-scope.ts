// Shows the search's scope before the search itself has loaded, so nothing changes when it does.
//
// That means the search fields' placeholders ("Search in <folder>"), the nav field's placeholder
// overlay with the folder in bold, and the scope and patch pills. Once loaded,
// search/search-options.ts keeps all of these up to date. Called by initSearchFields
// (search-fields.ts).

import type { SearchContext } from "../../search/search-context.ts";
import { $ } from "../../shared/dom.ts";
import { escapeHtml } from "../../shared/text.ts";

/**
 * Shows `context`'s scope in the search fields and the option pills, the way
 * search/search-options.ts will.
 */
export function showScope(context: SearchContext) {
  // The placeholder names the folder searched (its last part), or the patch at its top.
  const scopeName = context.dir ? context.dir.split("/").pop() : context.patch;
  $<HTMLInputElement>("#hero-search-input").placeholder = $<HTMLInputElement>(
    "#nav-search-input",
  ).placeholder = `Search in ${scopeName}`;

  // The nav search shows its placeholder with the scope in bold, as the phone menu's Search row and
  // the explore theme do. The field keeps its own placeholder (for screen readers and
  // :placeholder-shown), painted invisible. The .mini-search__placeholder overlay draws it over the
  // field instead, and follows every change to it (search/search-options.ts changes it when the
  // scope changes).
  {
    const navInput = $<HTMLInputElement>("#nav-search-input");
    const placeholderOverlay = $("#nav-search-box .mini-search__placeholder");
    const paintPlaceholder = () => {
      const match = /^(Search in )(.+)$/.exec(navInput.placeholder);
      placeholderOverlay.innerHTML = match
        ? `${match[1]}<b>${escapeHtml(match[2])}</b>`
        : escapeHtml(navInput.placeholder);
    };
    paintPlaceholder();
    new MutationObserver(paintPlaceholder).observe(navInput, { attributeFilter: ["placeholder"] });
  }

  // On home and at the top of a patch there is no folder to narrow the search to: "Current
  // folder" would search the whole patch, the same as "Global", so the scope pills are hidden.
  if (context.dir) {
    $(".search-options__scope [data-scope=folder]").title =
      `${context.patch}/${context.dir}/ and its subfolders (Alt L)`;
  } else {
    for (const group of document.querySelectorAll<HTMLElement>(".search-options__scope")) {
      group.hidden = true;
    }
  }

  // The page comes with pills for "latest" and "pbe" (parts/hero.html). On any other patch, add a
  // pill for it. Then mark this page's patch as selected.
  if (!$(`.search-options__patch [data-patch="${context.patch}"]`)) {
    $(".search-options__patch").insertAdjacentHTML(
      "beforeend",
      `<button type="button" data-patch="${context.patch}">${context.patch}</button>`,
    );
  }
  $(`.search-options__patch [data-patch="${context.patch}"]`).classList.add("is-selected");
}
