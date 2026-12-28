// The patch switcher (#version-menu-select, a select in the patch crumb): opens the same path in
// another patch, falling back up the tree if the path does not exist there. The list of patches is
// fetched on the first hover or focus, and cached in localStorage. Called by
// initListing (page/listing/listing.ts).
import { $ } from "../../../shared/dom.ts";
import { base } from "../../../shared/edition.ts";
import { pagePatch, pathSegments } from "../../../shared/page.ts";
import { cachedPatches, loadPatches } from "../../../shared/patches.ts";

/** Sets up the patch crumb's switcher (#version-menu-select), on pages that have one. */
export function initPatchSwitcher() {
  const patchSelect = $("#version-menu-select") as HTMLSelectElement | null;
  if (!patchSelect) {
    return;
  }

  /** Replaces the select's options with the patches, the current one selected. */
  const fillOptions = (patches: string[]) => {
    patchSelect.innerHTML = patches
      .map((patch) => `<option${patch === pagePatch ? " selected" : ""}>${patch}</option>`)
      .join("");
  };

  /** Fills the list from the cache when it is fresh (an hour), otherwise from the server. On a
   * failed fetch the select keeps what it has. */
  const refreshOptions = () => loadPatches().then(fillOptions, () => {});

  // Show a cached list right away, however old (up to 30 days); the hover or focus below
  // refreshes it once it is more than an hour old.
  const oldPatches = cachedPatches();
  if (oldPatches) {
    fillOptions(oldPatches);
  }

  patchSelect.parentNode!.addEventListener("pointerenter", refreshOptions, { once: true });
  patchSelect.addEventListener("focus", refreshOptions, { once: true });

  // Go to the same path in the chosen patch. Ask the server (a HEAD request on the JSON
  // listing) whether the path exists there; if not, drop the last folder and ask again, until
  // one exists or only the patch is left.
  patchSelect.onchange = async () => {
    const remainingPath = pathSegments.slice(1);
    while (remainingPath.length > 0) {
      const response = await fetch(`/json/${patchSelect.value}/${remainingPath.join("/")}/`, {
        method: "HEAD",
      }).catch(() => ({}) as Partial<Response>);
      if (response.ok) {
        break;
      }
      remainingPath.pop();
    }
    // keep the query string, which carries the sort
    location.href = `${base}/${[patchSelect.value, ...remainingPath].join("/")}/${location.search}`;
  };
}
