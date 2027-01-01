// What a champion is worked out with: the level and six items. It stays in sight while the numbers
// below it scroll by, so that they can be seen to change.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { SLOTS } from "../state/address";
import { pictureOf } from "../state/lists";
import type { NumbersState } from "../state/numbers";
import { LevelField } from "./LevelField";

/** BuildBar's props */
export interface BuildBarProps {
  t: Translate;
  state: NumbersState;
}

/** a slider and the slots, which open the item picker */
export const BuildBar: FunctionComponent<BuildBarProps> = ({ t, state }) => {
  return (
    <div class="build-bar">
      <LevelField t={t} state={state} level={state.build.value.level} />
      <button
        type="button"
        class="build-bar__slots"
        title={t("pickItems")}
        onClick={state.openPicker}
      >
        <Slots state={state} />
        <span class="build-bar__label">{t("items")}</span>
      </button>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  BuildBar.displayName = "BuildBar";
}

/** the six places; the first empty one has a plus */
function Slots({ state }: { state: NumbersState }) {
  const { items } = state.build.value;
  return Array.from({ length: SLOTS }, (_, index) => {
    const item = state.itemsById.value.get(items[index]);
    return (
      <span key={`${index}`} class="build-bar__slot">
        {item && (
          <img src={pictureOf(state.patch, item.icon)} alt={item.name} width={36} height={36} />
        )}
        {index === items.length && <Icon name="plus" class="sm" />}
      </span>
    );
  });
}
