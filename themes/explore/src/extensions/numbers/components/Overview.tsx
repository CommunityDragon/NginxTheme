// All champions, items, runes or augments, in the order a player looks for them: as tiles, and champions and items
// also with their numbers.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import { ThingTile, type TileThing } from "../../../components/ThingTile";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { inOrder, wordFor } from "../../../lib/words";
import { hasTable, type Kind } from "../state/address";
import {
  type Lane,
  type ListedAugment,
  type ListedItem,
  type Rune,
  textLang,
} from "../state/files";
import { type Group, rarities, shelves, trees } from "../state/groups";
import { STATS } from "../state/item-table";
import { foundChampions, foundItems, isFound, listed, pictureOf } from "../state/lists";
import { laterStats, rarityName, statName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { FormBar } from "./FormBar";
import { ChampionNumbers, ItemNumbers } from "./ListNumbers";
import { NothingFound } from "./NothingFound";
import { Notice } from "./Notice";
import { PageLink } from "./PageLink";

/** Overview's props */
export interface OverviewProps {
  t: Translate;
  state: NumbersState;
}

/** chips to narrow it down, and the tiles */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const { kind } = state.picks.value;
  if (kind === "units") {
    return null;
  }
  return (
    <>
      {hasTable(kind) && <FormBar t={t} state={state} />}
      {hasAny(state, kind) ? <List t={t} state={state} /> : <Notice t={t} state={state} />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

const hasAny = (state: NumbersState, kind: Exclude<Kind, "units">) =>
  kind === "champions" ? state.champions.value.champions.length > 0 : state[kind].value.length > 0;

/** what the bar over it says: the tiles, or a table; a patch without the numbers has only the tiles */
function List({ t, state }: OverviewProps) {
  const { kind, table } = state.picks.value;
  if (table.form !== "" && kind === "champions" && state.championStats.value.size > 0) {
    return <ChampionNumbers t={t} state={state} filters={<Chips t={t} state={state} />} />;
  }
  if (table.form !== "" && kind === "items") {
    return <ItemNumbers t={t} state={state} filters={<Chips t={t} state={state} />} />;
  }
  return (
    <>
      <Chips t={t} state={state} />
      {kind === "champions" ? <Champions state={state} t={t} /> : <Things state={state} t={t} />}
    </>
  );
}

/** what narrows the list down */
function Chips({ t, state }: OverviewProps) {
  return (
    <>
      <FilterChips
        chips={chipsOf(state, t)}
        picked={state.chips.value.only}
        onPick={(only) => state.pickChip({ only })}
      />
      {state.picks.value.kind === "champions" && <Lanes state={state} t={t} />}
    </>
  );
}

const ROLES = ["fighter", "tank", "mage", "assassin", "marksman", "support"];

/** roles of champions and stats of items */
function chipsOf(state: NumbersState, t: Translate) {
  const { kind } = state.picks.value;
  if (kind === "champions") {
    const roles = state.champions.value.champions.flatMap((champion) => champion.roles);
    return inOrder(ROLES, roles.filter(Boolean)).map((id) => ({
      id,
      name: wordFor(t, "role", id),
    }));
  }
  const stats = kind === "items" ? [...STATS, ...laterStats(listed(state).items, t)] : [];
  return stats.map((id) => ({ id, name: statName(id, t) }));
}

const LANES: Lane[] = ["TOP", "JUNGLE", "MIDDLE", "BOTTOM", "UTILITY"];

/** the client's own sign of a lane */
const signOf = (lane: Lane) =>
  `/lol/latest/plugins/rcp-fe-lol-static-assets/global/default/svg/position-${lane.toLowerCase()}.svg`;

/** the lanes to choose from, where the patch's files know them */
function Lanes({ t, state }: OverviewProps) {
  const all = [...state.championStats.value.values()].flatMap(({ positions = [] }) => positions);
  const lanes = inOrder(
    LANES,
    all.map(({ position }) => position),
  );
  return (
    <FilterChips
      chips={lanes.map((id) => ({ id, name: wordFor(t, "lane", id), icon: signOf(id) }))}
      picked={state.chips.value.lane}
      onPick={(lane) => state.pickChip({ lane })}
    />
  );
}

function Champions({ t, state }: OverviewProps) {
  const { lang } = state.champions.value;
  const shown = foundChampions(state);
  if (shown.length === 0) {
    return <NothingFound t={t} state={state} />;
  }
  return (
    <div class="numbers-faces" lang={lang}>
      {shown.map(({ key, name, icon }) => (
        <PageLink key={key} state={state} to={{ kind: "champions", key }} class="numbers-face">
          <img
            src={smallPicture(icon, 160)}
            alt=""
            width={64}
            height={64}
            loading="lazy"
            decoding="async"
          />
          <span>{name}</span>
        </PageLink>
      ))}
    </div>
  );
}

/** the groups of the kind that shows, with what fits the filter and the chip */
function groupsOf(state: NumbersState): Group<ListedItem | Rune | ListedAugment>[] {
  const { kind } = state.picks.value;
  if (kind === "items") {
    return shelves(foundItems(state));
  }
  const fits = (thing: Rune | ListedAugment) => isFound(state, thing);
  const { runes, augments } = listed(state);
  const words = state.words.value;
  return kind === "runes"
    ? trees(runes.filter(fits), words)
    : rarities(augments.filter(fits), words);
}

function Things({ t, state }: OverviewProps) {
  const { kind } = state.picks.value;
  const groups = groupsOf(state);
  const headingOf = (id: string) => rarityName(id, t, state.words.value);
  if (groups.length === 0) {
    return <NothingFound t={t} state={state} />;
  }

  return groups.map(({ id, title, rows }) => (
    <section key={id} class="numbers-group">
      <h3 lang={title && textLang}>
        {title ?? headingOf(id)}
        {kind !== "runes" && <span class="num">{rows[0].length}</span>}
      </h3>
      {rows
        .filter((row) => row.length > 0)
        .map((row) => (
          <div key={row[0].id} class="numbers-tiles">
            {row.map((thing) => (
              <PageLink
                key={thing.id}
                state={state}
                to={{ kind, key: String(thing.id) }}
                class="numbers-tile"
              >
                <ThingTile lang={textLang} thing={tileOf(state.patch, kind, thing)} />
              </PageLink>
            ))}
          </div>
        ))}
    </section>
  ));
}

const tileOf = (
  patch: string,
  kind: Kind,
  thing: ListedItem | Rune | ListedAugment,
): TileThing => ({
  name: thing.name,
  icon: pictureOf(patch, thing.icon),
  look: kind === "augments" ? "is-sign" : undefined,
  about: "priceTotal" in thing ? thing.priceTotal : undefined,
});
