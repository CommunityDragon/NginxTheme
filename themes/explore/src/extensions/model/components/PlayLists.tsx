// What the model can play: the animations of its skin and the skin's effects, a tab each, with a filter
// over the one that is open.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { clipRows, type PlayRow, PlayRows } from "../../../components/PlayRows";
import type { Translate } from "../../../lib/dict";
import { byLabel, effectLabel } from "../../../lib/effects/names";
import type { Viewer } from "../state/viewer";

/** PlayLists's props */
export interface PlayListsProps {
  t: Translate;
  viewer: Viewer;
}

/** the tabs over the filter and the list */
export const PlayLists: FunctionComponent<PlayListsProps> = ({ t, viewer }) => {
  const [open, setOpen] = useState<"animations" | "effects">("animations");
  const lists = { animations: clipRows(viewer), effects: effectRows(viewer) };

  return (
    <section class="model-lists">
      <div class="tabs model-lists__tabs" role="group">
        {(["animations", "effects"] as const).map((list) => (
          <button
            key={list}
            type="button"
            class={open === list ? "on" : ""}
            aria-pressed={open === list}
            onClick={() => setOpen(list)}
          >
            {t(list)} {lists[list].length > 0 && <span class="num">{lists[list].length}</span>}
          </button>
        ))}
      </div>
      <PlayRows
        key={open}
        rows={lists[open]}
        find={t(open === "animations" ? "filter" : "filterEffects")}
        none={t("noMatch")}
      >
        {open === "effects" && <NoEffects t={t} viewer={viewer} />}
        {open === "animations" && viewer.model.value && <p class="hint">{t("noAnimations")}</p>}
      </PlayRows>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  PlayLists.displayName = "PlayLists";
}

const effectRows = ({ character, effects, pickEffect }: Viewer): PlayRow[] =>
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
