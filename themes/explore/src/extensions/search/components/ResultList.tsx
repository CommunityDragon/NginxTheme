// The listbox: the notices above it, the rows (recents and pages found by name in labelled groups)
// and the button under it.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";
import { ResultRow } from "./ResultRow";

/** ResultList's props */
export interface ResultListProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

/** the listbox: files alone, or in groups: recent searches and files, champions and items and files */
export const ResultList: FunctionComponent<ResultListProps> = ({ palette }) => {
  const { tr: translate, rows, empty, thingCount } = palette;
  const options = rows.map((row, index) => (
    <ResultRow key={row.key} palette={palette} row={row} index={index} />
  ));
  // labelled groups of options inside the listbox
  const group = (id: string, label: string, children: ComponentChildren[]) =>
    children.length ? (
      <div role="group" key={id} aria-labelledby={id}>
        <div class="search-results__heading" id={id} role="presentation">
          {translate(label)}
        </div>
        {children}
      </div>
    ) : null;
  return (
    <>
      {/* the folder is not in the list at all (it is complete, or already past it): whole patch */}
      {palette.noFolder ? (
        <div class="search-results__heading search-results__heading--notice" key="nf">
          {translate("palette.noFolder")}
        </div>
      ) : null}
      {palette.near ? (
        <div class="search-results__heading search-results__heading--notice" key="nr">
          {translate("palette.near", { q: palette.searchedText })}
        </div>
      ) : null}
      <div id="cds-list" key="l" role="listbox" aria-label={translate("palette.label")}>
        {empty
          ? [
              group("cds-hq", "palette.recent", options.slice(0, palette.recentSearchCount)),
              group("cds-hf", "palette.opened", options.slice(palette.recentSearchCount)),
            ]
          : null}
        {thingCount > 0
          ? [
              group("cds-ht", palette.thingsTitle, options.slice(0, thingCount)),
              group("cds-hr", "palette.files", options.slice(thingCount)),
            ]
          : null}
        {!empty && thingCount === 0 ? options : null}
      </div>
      {buttonUnder(palette)}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ResultList.displayName = "ResultList";
}

/** under the list: "Show more" while there are more results, "Clear" under the recents */
function buttonUnder(palette: PaletteState) {
  const translate = palette.tr;
  if (palette.canShowMore) {
    return (
      <button class="search-results__more" type="button" key="more" onClick={palette.more}>
        {translate("palette.more")}
      </button>
    );
  }
  if (palette.empty) {
    return (
      <button class="search-results__more" type="button" key="clr" onClick={palette.clear}>
        {translate("palette.clear")}
      </button>
    );
  }
  return null;
}
