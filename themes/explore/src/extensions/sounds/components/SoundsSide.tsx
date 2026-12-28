// The side column: the champions, or everything else that has sounds, with a filter over them.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { Sounds } from "../state/sounds";

/** SoundsSide's props */
export interface SoundsSideProps {
  t: Translate;
  sounds: Sounds;
}

type List = "champions" | "others";

/** rows that stand in for the champions until their names are there */
const PLACEHOLDERS = Array.from({ length: 20 }, (_, index) => index);

/** the choice between the two lists, the filter and the list */
export const SoundsSide: FunctionComponent<SoundsSideProps> = ({ t, sounds }) => {
  const isShared = sounds.picks.value.bank !== "";
  const [chosen, setChosen] = useState<List>();
  const [filter, setFilter] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const shown = chosen ?? (isShared ? "others" : "champions");
  const isListed =
    shown === "others"
      ? sounds.bankGroups.value.length > 0
      : sounds.championList.value.champions.length > 0;
  // the one in the address may be far down the list
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>(".on");
    if (list.current) {
      list.current.scrollTop = row ? row.offsetTop - list.current.clientHeight / 2 : 0;
    }
  }, [isListed, shown]);

  const word = filter.trim().toLowerCase();
  const find = t(shown === "others" ? "findOther" : "findChampion");
  return (
    <div class="sounds-side">
      <div class="tabs sounds-side__tabs" role="tablist">
        {(["champions", "others"] as const).map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={name === shown}
            class={name === shown ? "on" : ""}
            onClick={() => {
              setChosen(name);
              setFilter("");
            }}
          >
            {t(name)}
          </button>
        ))}
      </div>
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={filter}
          placeholder={find}
          aria-label={find}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      <div class="sounds-side__list" ref={list}>
        {shown === "others" ? (
          <OtherRows t={t} sounds={sounds} word={word} />
        ) : (
          <ChampionRows sounds={sounds} word={word} />
        )}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SoundsSide.displayName = "SoundsSide";
}

/** the rows of a list that have the word in them */
interface RowsProps {
  sounds: Sounds;
  word: string;
}

function ChampionRows({ sounds, word }: RowsProps) {
  const { champions, lang } = sounds.championList.value;
  const { champion, bank } = sounds.picks.value;
  if (champions.length === 0) {
    return PLACEHOLDERS.map((row) => <div key={row} class="side-list__item sounds-side__empty" />);
  }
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
