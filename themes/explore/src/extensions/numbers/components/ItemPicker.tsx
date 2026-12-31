// The items to pick from. Back closes the dialog too, because it has a history entry of its own
// (state/numbers.ts).
import type { FunctionComponent } from "preact";
import { NoMatch } from "../../../components/NoMatch";
import { PickDialog } from "../../../components/PickDialog";
import { ThingTile } from "../../../components/ThingTile";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { SLOTS } from "../state/address";
import { textLang } from "../state/files";
import { shelves } from "../state/groups";
import { pictureOf } from "../state/lists";
import { isIn } from "../state/modes";
import type { NumbersState } from "../state/numbers";

/** ItemPicker's props */
export interface ItemPickerProps {
  t: Translate;
  state: NumbersState;
}

/** stays open until it is closed, since a build has six of them */
export const ItemPicker: FunctionComponent<ItemPickerProps> = ({ t, state }) => (
  <PickDialog
    label={t("pickItems")}
    isOpen={state.isPicking.value}
    onClose={state.closePicker}
    find={t("find_items")}
    header={
      <>
        <Picked t={t} state={state} />
        <button type="button" class="btn primary" onClick={state.closePicker}>
          {t("done")}
        </button>
      </>
    }
  >
    {(word, type) => <Shelves t={t} state={state} word={word} onType={type} />}
  </PickDialog>
);

if (import.meta.env.MODE === "development") {
  ItemPicker.displayName = "ItemPicker";
}

/** the build's six places; a press takes the item off */
function Picked({ t, state }: ItemPickerProps) {
  const { items } = state.build.value;
  return (
    <div class="item-picker__picked">
      {Array.from({ length: SLOTS }, (_, index) => {
        const item = state.itemsById.value.get(items[index]);
        const label = item && t("takeOff", { item: item.name });
        return (
          <button
            key={`${index}`}
            type="button"
            class="build-bar__slot"
            disabled={!item}
            title={label}
            aria-label={label}
            onClick={() => item && state.toggleItem(item.id)}
          >
            {item && <img src={pictureOf(state.patch, item.icon)} alt="" width={36} height={36} />}
          </button>
        );
      })}
    </div>
  );
}

/** what is typed over the items, and what types another word */
interface ShelvesProps extends ItemPickerProps {
  word: string;
  onType: (word: string) => void;
}

function Shelves({ t, state, word, onType }: ShelvesProps) {
  const { items } = state.build.value;
  const isFull = items.length >= SLOTS;
  const all = state.items.value.filter((item) => isIn(item, state.mode.value));
  const offered = all.filter(({ name }) => folded(name).includes(word));
  const groups = shelves(offered).filter(({ id }) => id !== "consumables");

  return (
    <>
      {state.items.value.length > 0 && groups.length === 0 && (
        <NoMatch
          text={t("noMatch")}
          nearest={nearestName(
            word,
            all.map(({ name }) => spelled(name)),
          )}
          onNearest={onType}
        />
      )}

      {groups.map(({ id, rows }) => (
        <section key={id} class="numbers-group">
          <h3>{t(`group_${id}`)}</h3>
          <div class="numbers-tiles">
            {rows[0].map((item) => {
              const isOn = items.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  class="numbers-tile"
                  aria-pressed={isOn}
                  disabled={isFull && !isOn}
                  onClick={() => state.toggleItem(item.id)}
                >
                  <ThingTile
                    lang={textLang}
                    thing={{
                      name: item.name,
                      icon: pictureOf(state.patch, item.icon),
                      about: item.priceTotal,
                    }}
                  />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </>
  );
}
