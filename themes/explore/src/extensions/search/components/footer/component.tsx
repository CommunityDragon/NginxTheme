// The key hints and the result count.
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../../state/use-palette";

export interface Props {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

export const Footer: FunctionComponent<Props> = ({ palette }) => {
  const { tr, n, prefix } = palette;
  // keys with nothing to act on (no rows; no link to copy) fade out where they stand: nothing moves
  const hint = (key: string, label: string, unavailable = false) => (
    <span class={unavailable ? "search-footer__key is-unavailable" : "search-footer__key"}>
      <kbd>{key}</kbd>
      {tr(label)}
    </span>
  );
  return (
    <div class="search-footer">
      <div class="search-footer__keys">
        {hint(tr("palette.kEsc"), "palette.kClose")}
        {prefix ? hint(tr("palette.kTab"), "palette.kScope") : null}
        {hint("↑↓", "palette.kMove", !n)}
        {hint("↵", "palette.kOpen", !n)}
        {hint("⇧↵", "palette.kCopy", !palette.anyUrl)}
      </div>
      <span class="search-footer__count">{palette.stat}</span>
    </div>
  );
};

if (import.meta.env.MODE === "development") Footer.displayName = "Footer";
