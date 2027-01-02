// The field, the way to the search with a picture, the phone's Cancel button and the loading bar under them.
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";
import { PaletteIcon } from "./PaletteIcon";

/** SearchBar's props */
export interface SearchBarProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
  /** closes the palette (the Cancel button) */
  onClose: () => void;
}

/** the field, the phone's Cancel button and the loading bar */
export const SearchBar: FunctionComponent<SearchBarProps> = ({ palette, onClose }) => {
  const { tr: translate, rowCount, chosen, downloading, progress } = palette;
  const barVisible = downloading || palette.going;
  const indeterminate = palette.going || (downloading && progress < 0);
  return (
    <div class="search-bar">
      <PaletteIcon name="search" />
      <input
        ref={palette.input}
        value={palette.query}
        placeholder={translate(palette.placeholder)}
        aria-label={translate("palette.label")}
        role="combobox"
        aria-expanded={rowCount > 0}
        aria-autocomplete="list"
        aria-controls={rowCount ? "cds-list" : undefined}
        aria-activedescendant={chosen >= 0 ? `cds-o${chosen}` : undefined}
        // Enter opens, Shift+Enter copies the link (the footer shows both)
        aria-keyshortcuts="Shift+Enter"
        autocomplete="off"
        autocapitalize="off"
        autocorrect="off"
        spellcheck={false}
        enterKeyHint="go"
        onInput={(e) => palette.onType(e.currentTarget.value)}
      />
      {palette.findUrl ? (
        <a
          class="search-bar__picture"
          href={palette.findUrl}
          aria-label={translate("palette.find")}
          title={translate("palette.find")}
        >
          <PaletteIcon name="picture" />
        </a>
      ) : null}
      <button class="search-bar__close" type="button" onClick={onClose}>
        {translate("palette.cancel")}
      </button>
      <div
        class={`search-bar__progress${barVisible ? " is-visible" : ""}${indeterminate ? " is-indeterminate" : ""}`}
        aria-hidden="true"
      >
        <i
          style={
            indeterminate
              ? undefined
              : { transform: `scaleX(${downloading ? Math.max(progress, 0.02) : 1})` }
          }
        />
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SearchBar.displayName = "SearchBar";
}
