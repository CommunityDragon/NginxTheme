// The side column: the champions with a filter over them.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import type { Sounds } from "../state/sounds";

/** ChampionSide's props */
export interface ChampionSideProps {
  t: Translate;
  sounds: Sounds;
}

/** rows that stand in for the champions until their names are there */
const PLACEHOLDERS = Array.from({ length: 20 }, (_, index) => index);

/** the filter and a row per champion */
export const ChampionSide: FunctionComponent<ChampionSideProps> = ({ t, sounds }) => {
  const [filter, setFilter] = useState("");
  const { champions, lang } = sounds.championList.value;
  const picked = sounds.picks.value.champion;
  const list = useRef<HTMLDivElement>(null);
  const isListed = champions.length > 0;
  // the champion of the address may be far down the list
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>(".on");
    if (list.current && row) {
      list.current.scrollTop = row.offsetTop - list.current.clientHeight / 2;
    }
  }, [isListed]);

  const word = filter.trim().toLowerCase();
  return (
    <div class="sounds-side">
      <label class="view-frame__find">
        <Icon name="search" class="sm" />
        <input
          type="search"
          value={filter}
          placeholder={t("findChampion")}
          aria-label={t("findChampion")}
          onInput={(e) => setFilter(e.currentTarget.value)}
        />
      </label>
      <div class="sounds-side__list" lang={lang} ref={list}>
        {!isListed &&
          PLACEHOLDERS.map((row) => <div key={row} class="side-list__item sounds-side__empty" />)}
        {champions
          .filter(({ words }) => words.includes(word))
          .map(({ key, name, icon }) => (
            <button
              key={key}
              type="button"
              class={key === picked ? "side-list__item on" : "side-list__item"}
              aria-pressed={key === picked}
              onClick={() => sounds.pick({ champion: key })}
            >
              <img src={icon} alt="" width={26} height={26} loading="lazy" />
              <span class="side-list__text">{name}</span>
            </button>
          ))}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionSide.displayName = "ChampionSide";
}
