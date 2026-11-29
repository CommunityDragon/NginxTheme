// The palette dialog. All behaviour lives in state/usePalette.ts; the parts below only draw it.
// Palette.css first: the shell's rules come before the parts' (same-specificity ties go to the later).
import "./Palette.css";
import { usePalette } from "../state/usePalette.ts";
import type { SearchOpts } from "../types.ts";
import { Footer } from "./Footer.tsx";
import { Results } from "./Results.tsx";
import { ScopeBar } from "./ScopeBar.tsx";
import { SearchBar } from "./SearchBar.tsx";

export function Palette({
  o,
  out,
  onClose,
}: {
  o: SearchOpts;
  /** closing: the exit animation is playing */
  out: boolean;
  onClose: () => void;
}) {
  const p = usePalette(o, onClose);
  return (
    <div class={out ? "cds-w bye" : "cds-w"}>
      {/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: a pointer shortcut; Esc and the Cancel button close it for keyboards */}
      <div class="cds-scrim" onClick={onClose} />
      <div
        ref={p.root}
        class="cds"
        role="dialog"
        aria-modal="true"
        aria-label={p.tr("palette.label")}
        onKeyDown={p.onKey}
        onMouseDown={p.onDown}
      >
        <SearchBar p={p} onClose={onClose} />
        <ScopeBar p={p} patch={o.patch} />
        <Results p={p} />
        <Footer p={p} />
        <div class="cds-sr" role="status">
          {p.live}
        </div>
      </div>
    </div>
  );
}
