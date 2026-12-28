// What the model can play: the animations of its skin and the skin's effects, a tab each, with a filter
// over the one that is open.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { byLabel, effectLabel } from "../../../lib/effects/names";
import type { Viewer } from "../state/viewer";

/** PlayLists's props */
export interface PlayListsProps {
  t: Translate;
  viewer: Viewer;
}

/** something to play */
interface Row {
  /** the game's own name for it */
  name: string;
  label: string;
  isCurrent: boolean;
  isWaiting: boolean;
  onPick: () => void;
}

/** the tabs, the filter and the list; the list scrolls inside a box of a fixed height */
export const PlayLists: FunctionComponent<PlayListsProps> = ({ t, viewer }) => {
  const [open, setOpen] = useState<"animations" | "effects">("animations");
  const [filter, setFilter] = useState("");
  const lists = { animations: clipRows(viewer), effects: effectRows(viewer) };
  const rows = lists[open];
  const shown = rows.filter((row) => matches(row, filter));
  const hint = t(open === "animations" ? "filter" : "filterEffects");

  return (
    <section class="model-lists">
      <div class="tabs model-lists__tabs" role="group">
        {(["animations", "effects"] as const).map((list) => (
          <button
            key={list}
            type="button"
            class={open === list ? "on" : ""}
            aria-pressed={open === list}
            onClick={() => {
              setOpen(list);
              setFilter("");
            }}
          >
            {t(list)} {lists[list].length > 0 && <span class="num">{lists[list].length}</span>}
          </button>
        ))}
      </div>
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={filter}
          disabled={rows.length === 0}
          placeholder={hint}
          aria-label={hint}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      <div class="model-lists__list">
        {shown.map((row) => (
          <PlayRow key={row.name} row={row} />
        ))}
        {rows.length > 0 && shown.length === 0 && <p class="hint">{t("noMatch")}</p>}
        {rows.length === 0 && open === "animations" && viewer.model.value && (
          <p class="hint">{t("noAnimations")}</p>
        )}
        {rows.length === 0 && open === "effects" && <NoEffects t={t} viewer={viewer} />}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  PlayLists.displayName = "PlayLists";
}

const clipRows = ({ model, clip, waiting, play }: Viewer): Row[] =>
  (model.value?.clips.clips ?? []).map((item) => ({
    name: item.name,
    label: item.label,
    isCurrent: clip.value === item,
    isWaiting: waiting.value === item,
    onPick: () => play(item),
  }));

const effectRows = ({ character, effects, pickEffect }: Viewer): Row[] =>
  effects.isOn.value && effects.status.value === "ready"
    ? effects.entries.value
        .map((item) => ({
          name: item.name,
          label: effectLabel(item.name, character),
          isCurrent: effects.picked.value === item,
          isWaiting: effects.waiting.value === item,
          onPick: () => pickEffect(item),
        }))
        .sort((one, other) => byLabel(one.label, other.label))
    : [];

/** every word of the filter is in the name */
function matches({ name, label }: Row, filter: string) {
  const words = `${label} ${name}`.toLowerCase();
  return filter
    .toLowerCase()
    .split(/\s+/)
    .every((word) => words.includes(word));
}

/** one animation or effect */
function PlayRow({ row }: { row: Row }) {
  const { name, label, isCurrent, isWaiting, onPick } = row;
  return (
    <button
      type="button"
      class={`model-lists__row${isCurrent ? " is-current" : ""}${isWaiting ? " is-waiting" : ""}`}
      aria-pressed={isCurrent}
      title={name}
      onClick={onPick}
    >
      {label}
    </button>
  );
}

/** why the list of effects is empty */
function NoEffects({ t, viewer: { effects } }: PlayListsProps) {
  if (!effects.isOn.value) {
    return (
      <div class="model-lists__off">
        <p class="hint">{t("effectsOff")}</p>
        <button type="button" class="chip" onClick={effects.toggle}>
          {t("turnOn")}
        </button>
      </div>
    );
  }
  return <p class="hint">{t(effects.status.value === "none" ? "noEffects" : "effectsLoading")}</p>;
}
