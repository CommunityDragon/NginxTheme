// What a model can play, one row each, with a filter over them: animations, or effects. Its styles are in
// styles/model-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import type { Clip } from "../lib/character/clips";
import type { ModelPlayer } from "../lib/viewer/player";
import { Icon } from "./Icon";

/** something to play */
export interface PlayRow {
  /** the game's own name for it */
  name: string;
  label: string;
  /** the label in English, where it is in another language: the filter finds that too */
  english?: string;
  /** what stands at the end of the row: the button of a fighter's move */
  hint?: string;
  isCurrent: boolean;
  isWaiting: boolean;
  onPick: () => void;
}

/** PlayRows' props */
export interface PlayRowsProps {
  rows: PlayRow[];
  /** what the filter finds: "Filter animations" */
  find: string;
  /** when it finds nothing */
  none: string;
  /** what stands in the place of an empty list */
  children?: ComponentChildren;
}

/** the filter and the list, which scrolls inside a box of a fixed height */
export const PlayRows: FunctionComponent<PlayRowsProps> = ({ rows, find, none, children }) => {
  const [filter, setFilter] = useState("");
  const shown = rows.filter((row) => matches(row, filter));
  return (
    <>
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          autocapitalize="off"
          autocorrect="off"
          value={filter}
          disabled={rows.length === 0}
          placeholder={find}
          aria-label={find}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      <div class="model-lists__list">
        {shown.map((row) => (
          <Row key={row.name} row={row} />
        ))}
        {rows.length > 0 && shown.length === 0 && <p class="hint">{none}</p>}
        {rows.length === 0 && children}
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  PlayRows.displayName = "PlayRows";
}

/** The animations of the model that shows. A page that knows more about them than the model's files has its own `clips`,
 *  with the same names */
export const clipRows = (
  { model, clip, waiting, play }: ModelPlayer,
  clips: Clip[] = model.value?.clips.clips ?? [],
): PlayRow[] =>
  clips.map((item) => ({
    name: item.name,
    label: item.label,
    english: item.english,
    hint: item.hint,
    isCurrent: clip.value?.name === item.name,
    isWaiting: waiting.value?.name === item.name,
    onPick: () => play(item),
  }));

/** every word of the filter is in one of the names */
function matches({ name, label, english = "" }: PlayRow, filter: string) {
  const words = `${label} ${english} ${name}`.toLowerCase();
  return filter
    .toLowerCase()
    .split(/\s+/)
    .every((word) => words.includes(word));
}

/** one animation or effect */
function Row({ row }: { row: PlayRow }) {
  const { name, label, hint, isCurrent, isWaiting, onPick } = row;
  return (
    <button
      type="button"
      class={`model-lists__row${isCurrent ? " is-current" : ""}${isWaiting ? " is-waiting" : ""}`}
      aria-pressed={isCurrent}
      title={name}
      onClick={onPick}
    >
      <span>{label}</span>
      {hint && <kbd>{hint}</kbd>}
    </button>
  );
}
