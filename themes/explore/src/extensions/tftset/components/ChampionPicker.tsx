// The champions the shop can offer, by what they cost, to look for one of them.
import type { FunctionComponent } from "preact";
import { PickDialog } from "../../../components/PickDialog";
import { ThingTile } from "../../../components/ThingTile";
import type { Translate } from "../../../lib/dict";
import { COST_COLORS } from "../../../lib/tft-costs";
import { textLang } from "../state/files";
import { byCost, pictureOf, wordsOf } from "../state/lists";
import { isInShop } from "../state/rules";
import type { SetState } from "../state/tftset";

/** ChampionPicker's props */
export interface ChampionPickerProps {
  t: Translate;
  state: SetState;
}

/** a press on a champion closes it */
export const ChampionPicker: FunctionComponent<ChampionPickerProps> = ({ t, state }) => (
  <PickDialog
    label={t("pickChampion")}
    isOpen={state.isPicking.value}
    onClose={() => state.closePicker()}
    find={t("find_champions")}
    header={
      <>
        <h3>{t("pickChampion")}</h3>
        <button type="button" class="btn" onClick={() => state.closePicker()}>
          {t("close")}
        </button>
      </>
    }
  >
    {(word) => <Offered t={t} state={state} word={word} />}
  </PickDialog>
);

if (import.meta.env.MODE === "development") {
  ChampionPicker.displayName = "ChampionPicker";
}

function Offered({ t, state, word }: ChampionPickerProps & { word: string }) {
  const { key: picked } = state.picks.value;
  const groups = byCost(
    state.champions.value.filter(
      (champion) => isInShop(champion) && wordsOf(state, champion).includes(word),
    ),
  );
  if (groups.length === 0) {
    return <p class="numbers-none">{t("noMatch")}</p>;
  }
  return groups.map(({ id, things }) => (
    <section key={id} class="numbers-group">
      <h3>{t("gold", { n: Number(id) })}</h3>
      <div class="numbers-tiles">
        {things.map(({ key, name, icon, cost }) => (
          <button
            key={key}
            type="button"
            class="numbers-tile"
            aria-pressed={key === picked}
            onClick={() => state.closePicker(key)}
          >
            <ThingTile
              lang={textLang}
              thing={{ name, icon: pictureOf(state.version, icon), ring: COST_COLORS[cost] }}
            />
          </button>
        ))}
      </div>
    </section>
  ));
}
