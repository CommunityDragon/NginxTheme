// The field, the phone's Cancel button and the loading bar under them.
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../../state/use-palette";
import { PaletteIcon } from "../palette-icon";

export interface Props {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
  /** closes the palette (the Cancel button) */
  onClose: () => void;
}

export const SearchBar: FunctionComponent<Props> = ({ palette, onClose }) => {
  const { tr, n, cur, dl, pct } = palette;
  const bar = dl || palette.going;
  const ind = palette.going || (dl && pct < 0);
  return (
    <div class="search-bar">
      <PaletteIcon name="search" />
      <input
        ref={palette.inp}
        value={palette.q}
        placeholder={tr("palette.placeholder")}
        aria-label={tr("palette.label")}
        role="combobox"
        aria-expanded={n > 0}
        aria-autocomplete="list"
        aria-controls={n ? "cds-list" : undefined}
        aria-activedescendant={cur >= 0 ? `cds-o${cur}` : undefined}
        // Enter opens, Shift+Enter copies the link (the footer shows both)
        aria-keyshortcuts="Shift+Enter"
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        enterKeyHint="go"
        onInput={(e) => palette.onType(e.currentTarget.value)}
      />
      <button class="cds-x" type="button" onClick={onClose}>
        {tr("palette.cancel")}
      </button>
      <div
        class={`search-bar__progress${bar ? " is-visible" : ""}${ind ? " is-indeterminate" : ""}`}
        aria-hidden="true"
      >
        <i style={ind ? undefined : { transform: `scaleX(${dl ? Math.max(pct, 0.02) : 1})` }} />
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") SearchBar.displayName = "SearchBar";
