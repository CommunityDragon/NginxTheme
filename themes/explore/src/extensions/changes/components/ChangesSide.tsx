// The side column: the patches, or the champions to see everything that was done to one.
import type { FunctionComponent } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { addressOf } from "../state/address";
import type { Changes } from "../state/changes";
import type { PatchInfo } from "../state/files";

/** ChangesSide's props */
export interface ChangesSideProps {
  t: Translate;
  changes: Changes;
}

const LISTS = ["patches", "champions"] as const;
type List = (typeof LISTS)[number];

/** rows that stand in until a list is there */
const PLACEHOLDERS = Array.from({ length: 20 }, (_, index) => index);

/** the choice between the two lists, the filter and the list */
export const ChangesSide: FunctionComponent<ChangesSideProps> = ({ t, changes }) => {
  const [chosen, setChosen] = useState<List>();
  const [filter, setFilter] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const shown = chosen ?? (changes.picks.value.champion ? "champions" : "patches");
  const isListed =
    shown === "patches"
      ? changes.patches.value.length > 0
      : changes.champions.value.list.length > 0;
  // the one in the address may be far down the list
  useEffect(() => {
    const row = list.current?.querySelector<HTMLElement>(".on");
    if (list.current) {
      list.current.scrollTop = row ? row.offsetTop - list.current.clientHeight / 2 : 0;
    }
  }, [isListed, shown]);

  const word = filter.trim().toLowerCase();
  const find = t(shown === "patches" ? "findPatch" : "findChampion");
  return (
    <div class="changes-side">
      <div class="tabs changes-side__tabs" role="tablist">
        {LISTS.map((name) => (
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
      <div class="changes-side__list" ref={list}>
        {!isListed &&
          PLACEHOLDERS.map((row) => <div key={row} class="side-list__item changes-side__empty" />)}
        {isListed && shown === "patches" && <PatchRows t={t} changes={changes} word={word} />}
        {isListed && shown === "champions" && <ChampionRows t={t} changes={changes} word={word} />}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ChangesSide.displayName = "ChangesSide";
}

/** the rows of a list that have the word in them */
interface RowsProps {
  changes: Changes;
  word: string;
}

/** a patch is another page */
function PatchRows({ t, changes, word }: RowsProps & { t: Translate }) {
  const isPatch = changes.picks.value.champion === "";
  const isFitting = ({ patch }: PatchInfo) =>
    `${patch} ${patch === "pbe" ? t("testServer") : ""}`.toLowerCase().includes(word);
  return changes.patches.value.filter(isFitting).map((info) => {
    const { patch } = info;
    const isPicked = isPatch && patch === changes.version.value;
    return (
      <a
        key={patch}
        class={isPicked ? "side-list__item on" : "side-list__item"}
        aria-current={isPicked ? "page" : undefined}
        href={`/${changes.game}/${patch}/${addressOf({})}`}
      >
        <span class="side-list__text">{patch === "pbe" ? t("testServer") : patch}</span>
        <span class="side-list__hint">{inShort(info, t)}</span>
      </a>
    );
  });
}

/** the most telling numbers of a patch: "18 champions · 4 skins" */
function inShort({ changed = {}, new: added = {} }: PatchInfo, t: Translate) {
  const parts = [];
  if (changed.champions) {
    parts.push(t("nChampions", { n: changed.champions }));
  }
  // a new set of TFT has no old champions
  if (!changed.champions && added.champions) {
    parts.push(`${t("new_champions")}: ${added.champions}`);
  }
  if (added.skins) {
    parts.push(t("nSkins", { n: added.skins }));
  }
  return parts.join(" · ");
}

function ChampionRows({ t, changes, word }: RowsProps & { t: Translate }) {
  const { list, lang } = changes.champions.value;
  return list
    .filter(({ words }) => words.includes(word))
    .map(({ key, name, icon, oldSet }) => {
      const isPicked = key === changes.picks.value.champion;
      return (
        <button
          key={key}
          type="button"
          lang={lang}
          class={isPicked ? "side-list__item on" : "side-list__item"}
          aria-pressed={isPicked}
          onClick={() => changes.pick({ champion: key })}
        >
          <img src={icon} alt="" width={26} height={26} loading="lazy" />
          <span class="side-list__text">{name}</span>
          {oldSet && <span class="side-list__hint">{t("set", { n: oldSet })}</span>}
        </button>
      );
    });
}
