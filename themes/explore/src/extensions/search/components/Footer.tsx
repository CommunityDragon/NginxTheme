// The key hints and the result count.
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";

/** Footer's props */
export interface FooterProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

/** the key hints and the result count */
export const Footer: FunctionComponent<FooterProps> = ({ palette }) => {
  const { tr: translate, rowCount, prefix } = palette;
  // keys with nothing to act on (no rows; no link to copy) fade out where they stand: nothing moves
  const hint = (key: string, label: string, unavailable = false) => (
    <span class={unavailable ? "search-footer__key is-unavailable" : "search-footer__key"}>
      <kbd>{key}</kbd>
      {translate(label)}
    </span>
  );
  return (
    <div class="search-footer">
      <div class="search-footer__keys">
        {hint(translate("palette.kEsc"), "palette.kClose")}
        {prefix ? hint(translate("palette.kTab"), "palette.kScope") : null}
        {hint("↑↓", "palette.kMove", !rowCount)}
        {hint("↵", "palette.kOpen", !rowCount)}
        {hint("⇧↵", "palette.kCopy", !palette.anyUrl)}
      </div>
      <span class="search-footer__count">{palette.countText}</span>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  Footer.displayName = "Footer";
}
