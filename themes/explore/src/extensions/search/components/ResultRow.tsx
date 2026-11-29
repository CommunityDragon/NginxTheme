import type { PaletteState } from "../state/usePalette.ts";
import type { Row } from "../types.ts";
import { Icon } from "./Icon.tsx";
import { nameOf, subOf } from "./Path.tsx";

/** one option: icon, name, folder line and (on a hover) the copy-link shortcut */
export function ResultRow({ p, r, i }: { p: PaletteState; r: Row; i: number }) {
  const on = i === p.cur;
  return (
    <a
      id={`cds-o${i}`}
      role="option"
      tabIndex={-1}
      aria-selected={on}
      class={on ? "cds-r on" : "cds-r"}
      href={r.url || undefined}
      data-u={r.url || undefined}
      onMouseMove={(e) => p.rowMove(i, e)}
      onClick={(e) => p.rowClick(r, e)}
      onAuxClick={() => p.rowAux(r)}
    >
      <Icon name={r.icon} />
      <span class="cds-tx">
        <span class="cds-a">{nameOf(r.name)}</span>
        {r.sub ? <span class="cds-b">{subOf(r.sub)}</span> : null}
      </span>
      {r.url ? (
        <span
          class={p.copied === r.url ? "cds-cp ok" : "cds-cp"}
          // a pointer shortcut inside the option, so no control of its own (an option holds no
          // interactive child): keyboards and screen readers use Shift+Enter
          aria-hidden="true"
          title={p.tr("palette.copy")}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            p.rowCopy(r);
          }}
        >
          <Icon name={p.copied === r.url ? "check" : "copy"} />
        </span>
      ) : null}
    </a>
  );
}
