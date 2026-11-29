import "./Footer.css";
import type { PaletteState } from "../state/usePalette.ts";

/** the key hints and the result count */
export function Footer({ p }: { p: PaletteState }) {
  const { tr, n, prefix } = p;
  // keys with nothing to act on (no rows; no link to copy) fade out where they stand: nothing moves
  const hint = (key: string, l: string, off = false) => (
    <span class={off ? "k na" : "k"}>
      <kbd>{key}</kbd>
      {tr(l)}
    </span>
  );
  return (
    <div class="cds-ft">
      <div class="cds-ks">
        {hint(tr("palette.kEsc"), "palette.kClose")}
        {prefix ? hint(tr("palette.kTab"), "palette.kScope") : null}
        {hint("↑↓", "palette.kMove", !n)}
        {hint("↵", "palette.kOpen", !n)}
        {hint("⇧↵", "palette.kCopy", !p.anyUrl)}
      </div>
      <span class="n">{p.stat}</span>
    </div>
  );
}
