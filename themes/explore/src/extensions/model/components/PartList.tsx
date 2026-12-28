// The parts of the model, each with a switch, and one for the whole model, to look at its effects alone.
// The parts the skin hides are off at the start.
import type { FunctionComponent } from "preact";
import { labelOf } from "../../../lib/character/clips";
import type { Translate } from "../../../lib/dict";
import type { Viewer } from "../state/viewer";

/** PartList's props */
export interface PartListProps {
  t: Translate;
  viewer: Viewer;
}

/** the switches; the list scrolls inside a box of a fixed height */
export const PartList: FunctionComponent<PartListProps> = ({ t, viewer }) => {
  const parts = viewer.model.value?.mesh.parts ?? [];
  return (
    <section class="model-parts">
      <div class="model-parts__header">
        <h3 class="model-view__label">
          {t("parts")} {parts.length > 0 && <span class="num">{parts.length}</span>}
        </h3>
        <label class="model-parts__whole">
          <input
            type="checkbox"
            checked={viewer.isModelShown.value}
            onChange={viewer.toggleModel}
          />
          <span>{t("showModel")}</span>
        </label>
      </div>
      <div class="model-parts__list">
        {parts.map((part) => (
          <label key={part.name} class="model-parts__row" title={part.name}>
            <input
              type="checkbox"
              checked={viewer.isOn(part)}
              onChange={() => viewer.toggle(part)}
            />
            <span>{labelOf(part.name)}</span>
          </label>
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  PartList.displayName = "PartList";
}
