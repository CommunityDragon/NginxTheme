// The side column: the champions, or everything else that has sounds, with a filter over them.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import { nearestName, spelled } from "../../../lib/nearest-name";
import type { Sounds } from "../state/sounds";

/** SoundsSide's props */
export interface SoundsSideProps {
  t: Translate;
  sounds: Sounds;
}

const LISTS = ["champions", "others"] as const;
type List = (typeof LISTS)[number];

/** the choice between the two lists, the filter and the list */
export const SoundsSide: FunctionComponent<SoundsSideProps> = ({ t, sounds }) => {
  const isShared = sounds.picks.value.bank !== "";
  const [chosen, setChosen] = useState<List>();
  const [filter, setFilter] = useState("");
  const shown = chosen ?? (isShared ? "others" : "champions");

  const word = folded(filter.trim());
  return (
    <SideColumn
      lists={LISTS.map((name) => ({ name, title: t(name) }))}
      shown={shown}
      onShow={(name) => {
        setChosen(name as List);
        setFilter("");
      }}
      filter={filter}
      onFilter={setFilter}
      find={t(shown === "others" ? "findOther" : "findChampion")}
      nearest={nearestIn(sounds, shown, filter)}
      // what the others show without a list is up to them
      isListed={shown === "others" || sounds.championList.value.champions.length > 0}
    >
      {shown === "others" ? (
        <OtherRows t={t} sounds={sounds} word={word} />
      ) : (
        <ChampionRows sounds={sounds} word={word} />
      )}
    </SideColumn>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsSide.displayName = "SoundsSide";
}

/** a name of the list that is nearly what was typed, when nothing is found; "" for none */
function nearestIn({ championList, bankGroups }: Sounds, shown: List, filter: string) {
  const rows =
    shown === "others"
      ? bankGroups.value.flatMap(({ banks }) =>
          banks.map(({ title, words }) => ({ name: title, words })),
        )
      : championList.value.champions;
  const word = folded(filter.trim());
  const isFound = rows.some(({ words }) => words.includes(word));
  return isFound
    ? ""
    : nearestName(
        filter,
        rows.map(({ name }) => spelled(name)),
      );
}

/** the rows of a list that have the word in them */
interface RowsProps {
  sounds: Sounds;
  word: string;
}

function ChampionRows({ sounds, word }: RowsProps) {
  const { champions, lang } = sounds.championList.value;
  const { champion, bank } = sounds.picks.value;
  return champions
    .filter(({ words }) => words.includes(word))
    .map(({ key, name, icon }) => {
      const isPicked = key === champion && !bank;
      return (
        <button
          key={key}
          type="button"
          lang={lang}
          class={isPicked ? "side-list__item on" : "side-list__item"}
          aria-pressed={isPicked}
          onClick={() => sounds.pick({ champion: key })}
        >
          <img src={icon} alt="" width={26} height={26} loading="lazy" />
          <span class="side-list__text">{name}</span>
        </button>
      );
    });
}

/** a part per group, open when something in it is picked or looked for */
function OtherRows({ t, sounds, word }: RowsProps & { t: Translate }) {
  const picked = sounds.bank.value;
  const groups = sounds.bankGroups.value;
  if (groups.length === 0) {
    const isWaiting =
      sounds.waitsForNames.value || (sounds.status.value === "waiting" && !sounds.patchInfo.value);
    return <p class="sounds-side__note">{t(isWaiting ? "loading" : "noOthers")}</p>;
  }
  return groups.map(({ group, banks }) => {
    const fitting = banks.filter(({ words }) => words.includes(word));
    const isOpen = word !== "" || group === (picked?.group ?? groups[0].group);
    return (
      fitting.length > 0 && (
        <details key={`${group}/${word !== ""}`} class="sounds-side__group" open={isOpen}>
          <summary>
            {t(`g_${group}`)} <span class="num">{fitting.length}</span>
          </summary>
          {fitting.map(({ id, title, lang, icon }) => (
            <button
              key={id}
              type="button"
              lang={lang}
              title={id}
              class={id === picked?.id ? "side-list__item on" : "side-list__item"}
              aria-pressed={id === picked?.id}
              onClick={() => sounds.pick({ bank: id })}
            >
              {icon && <img src={icon} alt="" width={26} height={26} loading="lazy" />}
              <span class="side-list__text">{title}</span>
            </button>
          ))}
        </details>
      )
    );
  });
}
