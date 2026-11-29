import "./SearchBar.css";
import type { PaletteState } from "../state/usePalette.ts";
import { Icon } from "./Icon.tsx";

/** the field, the phone's Cancel button and the loading bar under them */
export function SearchBar({
  p,
  onClose,
}: {
  p: PaletteState;
  onClose: () => void;
}) {
  const { tr, n, cur, dl, pct } = p;
  const bar = dl || p.going;
  const ind = p.going || (dl && pct < 0);
  return (
    <div class="cds-in">
      <Icon name="search" />
      <input
        ref={p.inp}
        value={p.q}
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
        onInput={(e) => p.onType(e.currentTarget.value)}
      />
      <button class="cds-x" type="button" onClick={onClose}>
        {tr("palette.cancel")}
      </button>
      <div
        class={`cds-pb${bar ? " on" : ""}${ind ? " ind" : ""}`}
        aria-hidden="true"
      >
        <i
          style={
            ind
              ? undefined
              : { transform: `scaleX(${dl ? Math.max(pct, 0.02) : 1})` }
          }
        />
      </div>
    </div>
  );
}
