// All champions, items, runes or augments, in the order a player looks for them: as tiles, and champions and items
// also with their numbers.
import type { FunctionComponent } from "preact";
import { ThingTile, type TileThing } from "../../../components/ThingTile";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { hasTable, type Kind } from "../state/address";
import { type ListedAugment, type ListedItem, type Rune, textLang } from "../state/files";
import { foundChampions, pictureOf } from "../state/lists";
import { rarityName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { FilterBar } from "./FilterBar";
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

/** what narrows it down and how it shows stand there before the list does */
export const Overview: FunctionComponent<OverviewProps> = ({ t, state }) => {
  const { kind } = state.list.value;
  const isTable = state.form.value !== "";
  return (
    <>
      <div class="list-top">
        {!isTable && <FilterBar t={t} state={state} />}
        {hasTable(kind) && <FormBar t={t} state={state} />}
      </div>
      {hasAny(state, kind) ? <List t={t} state={state} /> : <Notice t={t} state={state} isOfList />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  Overview.displayName = "Overview";
}

const hasAny = (state: NumbersState, kind: Kind) =>
  kind === "champions"
    ? state.champions.value.champions.length > 0
    : kind !== "units" && state[kind].value.length > 0;

/** what the bar over it says: the tiles, or a table with the filters in it */
function List({ t, state }: OverviewProps) {
  const isOfChampions = state.list.value.kind === "champions";
  if (state.form.value !== "") {
    return isOfChampions ? (
      <ChampionNumbers t={t} state={state} />
    ) : (
      <ItemNumbers t={t} state={state} />
    );
  }
  return isOfChampions ? <Champions t={t} state={state} /> : <Things t={t} state={state} />;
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
        <PageLink
          key={key}
          state={state}
          from={state.list.value}
          to={{ kind: "champions", key }}
          class="numbers-face"
        >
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

function Things({ t, state }: OverviewProps) {
  const from = state.list.value;
  const { kind } = from;
  const groups = state.groups.value;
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
                from={from}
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
