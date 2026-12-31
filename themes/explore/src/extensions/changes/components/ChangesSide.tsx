// The side column: the patches, or the champions to see everything that was done to one.
import { Fragment, type FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { SideColumn } from "../../../components/SideColumn";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { historyOf, pageAt } from "../state/address";
import { type Changes, TEST_SERVER } from "../state/changes";
import type { PatchInfo } from "../state/files";
import { buildDay } from "../state/names";
import { isOtherGame, titleOf } from "../state/other-games";

/** ChangesSide's props */
export interface ChangesSideProps {
  t: Translate;
  changes: Changes;
}

const LISTS = ["patches", "champions"] as const;
type List = (typeof LISTS)[number];

/** the choice between the two lists, the filter and the list */
export const ChangesSide: FunctionComponent<ChangesSideProps> = ({ t, changes }) => {
  const [chosen, setChosen] = useState<List>();
  const [filter, setFilter] = useState("");
  const shown = chosen ?? (changes.picks.value.champion ? "champions" : "patches");
  const isListed =
    shown === "patches"
      ? changes.patches.value.length > 0
      : changes.champions.value.list.length > 0;

  const word = folded(filter.trim());
  const champions = shown === "champions" ? changes.champions.value.list : [];
  const isFound = champions.some(({ words }) => words.includes(word));
  const names = isFound ? [] : champions.map(({ name }) => spelled(name));
  return (
    <SideColumn
      lists={changes.hasChampions ? LISTS.map((name) => ({ name, title: t(name) })) : undefined}
      shown={shown}
      onShow={(name) => {
        setChosen(name as List);
        setFilter("");
      }}
      filter={filter}
      onFilter={setFilter}
      find={t(shown === "patches" ? "findPatch" : "findChampion")}
      nearest={nearestName(filter, names)}
      isListed={isListed}
    >
      {shown === "patches" ? (
        <PatchRows t={t} changes={changes} word={word} />
      ) : (
        <ChampionRows t={t} changes={changes} word={word} />
      )}
    </SideColumn>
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
  const isPatch = historyOf(changes.picks.value) === "" && changes.picks.value.build === "";
  const nameOf = (patch: string) =>
    patch === TEST_SERVER ? t("testServer") : changes.nameOfVersion(patch);
  const isFitting = ({ patch }: PatchInfo) => folded(`${patch} ${nameOf(patch)}`).includes(word);

  return changes.patches.value.filter(isFitting).map((info) => {
    const { patch } = info;
    const isPicked = isPatch && patch === changes.version.value;
    return (
      <Fragment key={patch}>
        <a
          class={isPicked ? "side-list__item on" : "side-list__item"}
          aria-current={isPicked ? "page" : undefined}
          href={changes.pageOfPatch(patch)}
        >
          <span class="side-list__text">{nameOf(patch)}</span>
          <span class="side-list__hint">
            {isOtherGame(changes.game) ? mostTelling(changes.game, info, t) : inShort(info, t)}
          </span>
        </a>
        {patch === TEST_SERVER && <BuildRows t={t} changes={changes} />}
      </Fragment>
    );
  });
}

/** builds shown before "Show all" */
const FEW = 8;

/** the builds of the test server, below its row */
function BuildRows({ t, changes }: Pick<ChangesSideProps, "t" | "changes">) {
  const { build: picked } = changes.picks.value;
  const isHistory = historyOf(changes.picks.value) !== "";
  const all = changes.builds.value;
  const [isAll, setIsAll] = useState(all.findIndex(({ build }) => build === picked) >= FEW);
  const shown = isAll ? all : all.slice(0, FEW);

  return (
    <>
      {shown.map((info) => {
        const isPicked = !isHistory && info.build === picked;
        return (
          <a
            key={info.build}
            class={`side-list__item changes-side__build${isPicked ? " on" : ""}`}
            aria-current={isPicked ? "page" : undefined}
            href={pageAt(changes.game, TEST_SERVER, { build: info.build })}
          >
            <span class="side-list__text">{buildDay(info.build)}</span>
            <span class="side-list__hint">{inShort(info, t)}</span>
          </a>
        );
      })}
      {shown.length < all.length && (
        <button
          type="button"
          class="side-list__item changes-side__build"
          onClick={() => setIsAll(true)}
        >
          <span class="side-list__hint">{t("showAll", { n: all.length })}</span>
        </button>
      )}
    </>
  );
}

/** the most telling numbers of a patch: "18 champions · 4 skins" */
function inShort({ changed = {}, new: added = {} }: Omit<PatchInfo, "patch">, t: Translate) {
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

/** what says most about a version of the other games: the first of these that it has, and its skins */
const TELLING: Record<string, string[]> = {
  val: ["agents", "weapons", "maps", "modes"],
  "2xko": ["fighters"],
  lor: ["cards", "champions", "relics", "powers"],
};

/** "New agents: 1 · 4 skins", or what it changed when nothing is new */
function mostTelling(game: string, { changed = {}, new: added = {} }: PatchInfo, t: Translate) {
  const newKind = [...TELLING[game], ...Object.keys(added)].find((kind) => added[kind]);
  const changedKind = Object.keys(changed)[0];
  const parts = [];
  if (newKind && newKind !== "skins" && (TELLING[game].includes(newKind) || !added.skins)) {
    parts.push(`${titleOf(t, "new", game, newKind)}: ${added[newKind]}`);
  }
  if (added.skins) {
    parts.push(t("nSkins", { n: added.skins }));
  }
  if (!newKind && changedKind) {
    parts.push(`${titleOf(t, "changed", game, changedKind)}: ${changed[changedKind]}`);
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
