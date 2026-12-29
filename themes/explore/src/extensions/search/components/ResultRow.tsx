// One option: icon or picture, name, folder line and (on a hover) the copy-link shortcut.
import type { FunctionComponent } from "preact";
import { nameOf, subOf } from "../state/highlight";
import type { Row } from "../state/types";
import type { PaletteState } from "../state/use-palette";
import { PaletteIcon } from "./PaletteIcon";
import { RowPicture } from "./RowPicture";

/** ResultRow's props */
export interface ResultRowProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
  /** the page, file, recent search or opened file shown */
  row: Row;
  /** its place in the list (the option's id, the selection) */
  index: number;
}

/** one option of the list */
export const ResultRow: FunctionComponent<ResultRowProps> = ({ palette, row, index }) => {
  const selected = index === palette.chosen;
  return (
    <a
      id={`cds-o${index}`}
      role="option"
      tabIndex={-1}
      aria-selected={selected}
      class={selected ? "search-result is-selected" : "search-result"}
      href={row.url || undefined}
      data-u={row.url || undefined}
      onMouseMove={(e) => palette.rowMove(index, e)}
      onClick={(e) => palette.rowClick(row, e)}
      onAuxClick={() => palette.rowAux(row)}
    >
      <RowPicture row={row} />
      <span class="search-result__text">
        <span class="search-result__name" lang={row.lang}>
          {nameOf(row.name)}
        </span>
        {row.folder ? <span class="search-result__folder">{subOf(row.folder)}</span> : null}
      </span>
      {row.url ? (
        <span
          class={
            palette.copied === row.url ? "search-result__copy is-copied" : "search-result__copy"
          }
          // a pointer shortcut inside the option, so no control of its own (an option holds no
          // interactive child): keyboards and screen readers use Shift+Enter
          aria-hidden="true"
          title={palette.tr("palette.copy")}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            palette.rowCopy(row);
          }}
        >
          <PaletteIcon name={palette.copied === row.url ? "check" : "copy"} />
        </span>
      ) : null}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  ResultRow.displayName = "ResultRow";
}
