// The parts of a model in 3D, each with a switch. The ones it hides are off at the start. Its styles are in
// styles/model-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { labelOf } from "../lib/character/clips";
import type { ModelPlayer } from "../lib/viewer/player";

/** some parts have the name of what they are painted with: "Rocks_A_MAT" */
const MATERIAL_ENDING = /_mat\d*$/i;

/** PartList's props */
export interface PartListProps {
  title: string;
  player: ModelPlayer;
  /** a switch of the view's own, beside the title */
  children?: ComponentChildren;
}

/** the switches; the list scrolls inside a box of a fixed height */
export const PartList: FunctionComponent<PartListProps> = ({ title, player, children }) => {
  const all = player.model.value?.mesh.parts ?? [];
  // an arena has many of one name, which go on and off together
  const parts = [...new Map(all.map((part) => [part.name, part])).values()];
  return (
    <section class="model-parts">
      <div class="model-parts__header">
        <h3 class="model-view__label">
          {title} {parts.length > 0 && <span class="num">{parts.length}</span>}
        </h3>
        {children}
      </div>
      <div class="model-parts__list">
        {parts.map((part) => (
          <label key={part.name} class="model-parts__row" title={part.name}>
            <input
              type="checkbox"
              checked={player.isOn(part)}
              onChange={() => player.toggle(part)}
            />
            <span>{labelOf(part.name.replace(MATERIAL_ENDING, ""))}</span>
          </label>
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  PartList.displayName = "PartList";
}
