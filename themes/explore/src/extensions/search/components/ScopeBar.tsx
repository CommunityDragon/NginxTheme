// Where the search looks: always the patch, and in a folder a choice of that folder or all of it.
// What fits on the row is ../../state/use-scope-fit.ts.
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";
import { useScopeFit } from "../state/use-scope-fit";

/** ScopeBar's props */
export interface ScopeBarProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
  /** the patch searched, e.g. "lol/latest" */
  patch: string;
}

/** the patch, and in a folder the folder-or-patch choice */
export const ScopeBar: FunctionComponent<ScopeBarProps> = ({ palette, patch }) => {
  const { tr: translate, prefix, searchedFolder } = palette;
  const { pathRef, pathLabel, patchHidden } = useScopeFit(palette, patch);
  return (
    <div class="search-scope" role="group" aria-label={translate("search.in", { scope: patch })}>
      <span
        class={prefix && patchHidden ? "search-scope__patch is-hidden" : "search-scope__patch"}
        aria-hidden="true"
      >
        {patch}
      </span>
      {prefix
        ? [
            <button
              type="button"
              key="d"
              class="search-scope__folder"
              aria-pressed={searchedFolder !== ""}
              title={`/${patch}/${prefix}`}
              onClick={() => palette.pickScope("dir")}
            >
              {translate("palette.folder")}
              {/* its path, or as many of its last folders as fit ("…/ahri/"); read out in full */}
              <span
                ref={pathRef}
                class={pathLabel ? "search-scope__path" : "search-scope__path is-empty"}
              >
                {pathLabel === prefix
                  ? prefix
                  : [
                      <span key="v" aria-hidden="true">
                        {pathLabel}
                      </span>,
                      <span key="s" class="search-visually-hidden">
                        {prefix}
                      </span>,
                    ]}
              </span>
            </button>,
            <button
              type="button"
              key="a"
              aria-pressed={!searchedFolder}
              onClick={() => palette.pickScope("all")}
            >
              {translate("palette.patch")}
            </button>,
          ]
        : null}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ScopeBar.displayName = "ScopeBar";
}
