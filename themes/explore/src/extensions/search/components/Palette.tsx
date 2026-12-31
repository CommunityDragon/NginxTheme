// The palette dialog. All behaviour lives in ../../state/use-palette.ts; the parts below only
// draw it.
import type { FunctionComponent } from "preact";
import { AugmentTints } from "../../../components/AugmentTints";
import type { SearchOpts } from "../state/types";
import { usePalette } from "../state/use-palette";
import { Footer } from "./Footer";
import { InsideLink } from "./InsideLink";
import { PageLinks } from "./PageLinks";
import { Results } from "./Results";
import { ScopeBar } from "./ScopeBar";
import { SearchBar } from "./SearchBar";

/** Palette's props */
export interface PaletteProps {
  /** where it searches and how it talks (../../state/mount.tsx fills in the defaults) */
  options: SearchOpts;
  /** the exit animation is playing */
  closing: boolean;
  /** closes the palette */
  onClose: () => void;
}

/** the search dialog: the field, the scope row, the results and the footer */
export const Palette: FunctionComponent<PaletteProps> = ({ options, closing, onClose }) => {
  const palette = usePalette(options, onClose);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: a picture can be let go anywhere on it; the field's button is there for everybody
    <div
      class={closing ? "search-palette is-closing" : "search-palette"}
      onPaste={palette.picture.onPaste}
      onDragOver={palette.picture.onDragOver}
      onDragLeave={palette.picture.onDragLeave}
      onDrop={palette.picture.onDrop}
    >
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: a pointer shortcut; Esc and the Cancel button close it for keyboards */}
      <div class="search-palette__scrim" onClick={onClose} />
      <div
        ref={palette.root}
        class={
          palette.picture.isDragged
            ? "search-palette__dialog is-dragged-over"
            : "search-palette__dialog"
        }
        role="dialog"
        aria-modal="true"
        aria-label={palette.tr("palette.label")}
        onKeyDown={palette.onKey}
        onMouseDown={palette.onMouseDown}
      >
        <SearchBar palette={palette} onClose={onClose} />
        <div class="search-scope-row">
          <ScopeBar palette={palette} patch={options.patch} />
          <InsideLink palette={palette} class="search-scope-row__inside" />
        </div>
        <AugmentTints />
        <PageLinks palette={palette} patch={options.patch} />
        <Results palette={palette} />
        <Footer palette={palette} />
        <div class="search-visually-hidden" role="status">
          {palette.announcement}
        </div>
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Palette.displayName = "Palette";
}
