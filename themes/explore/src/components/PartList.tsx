// The parts of a model in 3D, each with a switch. The ones it hides are off at the start. Its styles are in
// styles/model-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { localNames } from "../lib/character/clip-names";
import { labelOf } from "../lib/character/clips";
import type { ModelPlayer } from "../lib/viewer/player";

/** some parts have the name of what they are painted with: "Rocks_A_MAT" */
const MATERIAL_ENDING = /_mat\d*$/i;

/** PartList's props */
export interface PartListProps {
  title: string;
  player: ModelPlayer;
  /** what a view calls the parts in English, by their names in the file */
  namesOf?: (names: string[]) => string[];
  /** a switch of the view's own, beside the title */
  children?: ComponentChildren;
}

const plainNames = (names: string[]) =>
  names.map((name) => labelOf(name.replace(MATERIAL_ENDING, "")));

/** the switches; the list scrolls inside a box of a fixed height */
export const PartList: FunctionComponent<PartListProps> = (props) => {
  const { title, player, namesOf = plainNames, children } = props;
  const all = player.model.value?.mesh.parts ?? [];
  // an arena has many of one name, which go on and off together
  const parts = [...new Map(all.map((part) => [part.name, part])).values()];
  const names = localNames(namesOf(parts.map(({ name }) => name)));

  return (
    <section class="model-parts">
      <div class="model-parts__header">
        <h3 class="model-view__label">
          {title} {parts.length > 0 && <span class="num">{parts.length}</span>}
        </h3>
        {children}
      </div>
      <div class="model-parts__list">
        {parts.map((part, place) => (
          <label key={part.name} class="model-parts__row" title={part.name}>
            <input
              type="checkbox"
              checked={player.isOn(part)}
              onChange={() => player.toggle(part)}
            />
            <span>{names[place]}</span>
          </label>
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  PartList.displayName = "PartList";
}
