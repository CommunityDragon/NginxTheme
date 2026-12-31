// The champions the shop can offer, by what they cost, to look for one of them.
import type { FunctionComponent } from "preact";
import { NoMatch } from "../../../components/NoMatch";
import { PickDialog } from "../../../components/PickDialog";
import { ThingTile } from "../../../components/ThingTile";
import type { Translate } from "../../../lib/dict";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { costColor } from "../../../lib/tft-costs";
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
    {(word, type) => <Offered t={t} state={state} word={word} onType={type} />}
  </PickDialog>
);

if (import.meta.env.MODE === "development") {
  ChampionPicker.displayName = "ChampionPicker";
}

/** what is typed over the champions, and what types another word */
interface OfferedProps extends ChampionPickerProps {
  word: string;
  onType: (word: string) => void;
}

function Offered({ t, state, word, onType }: OfferedProps) {
  const { key: picked } = state.picks.value;
  const all = state.champions.value.filter(isInShop);
  const groups = byCost(all.filter((champion) => wordsOf(state, champion).includes(word)));
  if (groups.length === 0) {
    const names = all.map(({ name }) => spelled(name));
    return <NoMatch text={t("noMatch")} nearest={nearestName(word, names)} onNearest={onType} />;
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
              lang={state.textLang}
              thing={{ name, icon: pictureOf(state.version, icon), ring: costColor(cost) }}
            />
          </button>
        ))}
      </div>
    </section>
  ));
}
