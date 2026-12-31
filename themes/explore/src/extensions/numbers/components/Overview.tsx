// All champions, items, runes or augments, in the order a player looks for them.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import { ThingTile, type TileThing } from "../../../components/ThingTile";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import { smallPicture } from "../../../lib/small-picture";
import { inOrder, wordFor } from "../../../lib/words";
import type { Kind } from "../state/address";
import {
  type Lane,
  type ListedAugment,
  type ListedItem,
  type Rune,
  textLang,
} from "../state/files";
import { type Group, rarities, shelves, trees } from "../state/groups";
import { listed, matchesWord, pictureOf, wordOf } from "../state/lists";
import { laterStats, rarityName, statName } from "../state/names";
import type { NumbersState } from "../state/numbers";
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

  const isThere = state[kind].value !== undefined && hasAny(state, kind);
  if (!isThere) {
    return <Notice t={t} state={state} />;
  }
  return (
    <>
      <FilterChips
        chips={chipsOf(state, t)}
        picked={state.only.value}
        onPick={(id) => {
          state.only.value = id;
        }}
      />
      {kind === "champions" && <Lanes state={state} t={t} />}
      {kind === "champions" ? <Champions state={state} t={t} /> : <Things state={state} t={t} />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

const hasAny = (state: NumbersState, kind: Exclude<Kind, "units">) =>
  kind === "champions" ? state.champions.value.champions.length > 0 : state[kind].value.length > 0;

const ROLES = ["fighter", "tank", "mage", "assassin", "marksman", "support"];

const STATS = [
  "abilityPower",
  "attackDamage",
  "health",
  "armor",
  "magicResist",
  "attackSpeed",
  "critChance",
  "abilityHaste",
  "mana",
  "moveSpeed",
  "lifeSteal",
];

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
  const lanes = inOrder(LANES, [...state.lanes.value.values()].flat());
  return (
    <FilterChips
      chips={lanes.map((id) => ({ id, name: wordFor(t, "lane", id), icon: signOf(id) }))}
      picked={state.lane.value}
      onPick={(id) => {
        state.lane.value = id;
      }}
    />
  );
}

function Champions({ t, state }: OverviewProps) {
  const { champions, lang } = state.champions.value;
  const word = wordOf(state);
  const only = state.only.value;
  const lane = state.lane.value;
  const isIn = (key: string) => lane === "" || state.lanes.value.get(key)?.includes(lane);

  const shown = champions.filter(
    ({ key, words, roles }) =>
      (words.includes(word) || matchesWord(state, key, word)) &&
      (only === "" || roles.includes(only)) &&
      isIn(key),
  );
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

/** the stats of an item that a chip stands for: percent and flat move speed are one */
const hasStat = (item: ListedItem, stat: string) =>
  item.stats[stat] !== undefined || item.stats[`${stat}Percent`] !== undefined;

/** the groups of the kind that shows, with what fits the filter and the chip */
function groupsOf(state: NumbersState): Group<ListedItem | Rune | ListedAugment>[] {
  const { kind } = state.picks.value;
  const word = wordOf(state);
  const only = state.only.value;
  const fits = ({ name, summary = "", id }: ListedItem | Rune | ListedAugment) =>
    folded(`${name} ${summary} ${id}`).includes(word) || matchesWord(state, id, word);
  const { items, runes, augments } = listed(state);
  if (kind === "items") {
    return shelves(items.filter((item) => fits(item) && (only === "" || hasStat(item, only))));
  }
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
