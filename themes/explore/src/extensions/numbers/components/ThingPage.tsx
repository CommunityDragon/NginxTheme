// An item, a rune or an augment: what it gives, what it does, and what belongs to it.
import type { ComponentChildren, FunctionComponent } from "preact";
import { AllNumbers } from "../../../components/AllNumbers";
import { GivenStats } from "../../../components/GivenStats";
import { ThingTile } from "../../../components/ThingTile";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import type { GameWord } from "../../../lib/words";
import type { Kind } from "../state/address";
import {
  type Augment,
  fileOfPage,
  type Item,
  inMode,
  type ListedAugment,
  type ListedItem,
  numbersOf,
  type Rune,
  textLang,
} from "../state/files";
import { isCurrent, trees } from "../state/groups";
import { listed, pictureOf } from "../state/lists";
import { modeName, toldModes, USUAL_MODE } from "../state/modes";
import { amountOf, rarityName, statName } from "../state/names";
import type { NumbersState } from "../state/numbers";
import { THING_STEPS } from "../state/steps";
import { AbilityText } from "./AbilityText";
import { BesideLink } from "./BesideLink";
import { History } from "./History";
import { HistoryPage } from "./HistoryPage";
import { ModeLinks } from "./ModeLinks";
import { Notice } from "./Notice";
import { PageHeader } from "./PageHeader";
import { PageLink } from "./PageLink";
import { PageTabs } from "./PageTabs";
import { SincePart } from "./SincePart";

/** ThingPage's props */
export interface ThingPageProps {
  t: Translate;
  state: NumbersState;
}

type Thing = Item | Rune | Augment;
type ListedThing = ListedItem | Rune | ListedAugment;

/** the name is there before the numbers are, so that nothing below it moves. A short page is as high as the window, or
 *  its numbers would pull up what is below */
export const ThingPage: FunctionComponent<ThingPageProps> = ({ t, state }) => {
  const { value: thing } = state.thing;
  const { value: outline } = state.outline;
  const status = state.status.value;
  const { kind, key, page } = state.picks.value;
  if (page === "" && (status === "none" || status === "failed")) {
    return <Notice t={t} state={state} />;
  }

  // only the history has something that is no longer there
  const isGone = page === "history" && state.history.versions.value[0]?.data === null;
  // the table has what the shop sells: until the list is there it is taken to be one of them
  const { items } = listed(state);
  const isSold = items.length === 0 || items.some(({ id }) => String(id) === key);
  const isInShop = kind === "items" && isSold;
  const known = outline && aboutOf(outline, t, state.words.value);
  const about = kind === "items" ? <span class="numbers-price">{known}</span> : known;
  return (
    <>
      <PageHeader t={t} state={state} subtitle={isGone ? t("removed") : about}>
        {isInShop && <BesideLink t={t} state={state} />}
        <a class="chip" href={fileOfPage(state.patch, kind, key, page)} title={t("file")}>
          JSON
        </a>
      </PageHeader>
      <PageTabs t={t} state={state} />
      <div key={page} class="view-page page-rest">
        {page === "history" ? (
          <HistoryPage t={t} state={state} />
        ) : (
          <About t={t} state={state} kind={kind} thing={thing} />
        )}
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ThingPage.displayName = "ThingPage";
}

type AboutProps = ThingPageProps & { kind: Kind; thing: Thing };

/** its numbers stay formulas: nobody wears it here */
function About({ t, state, kind, thing }: Partial<AboutProps> & Omit<AboutProps, "thing">) {
  if (!thing) {
    return <Notice t={t} state={state} />;
  }
  const mode = state.mode.value;
  const shown = mode === USUAL_MODE ? thing : inMode(thing, mode);

  return (
    <>
      <section class="numbers-card">
        {"stats" in thing && <GivenStats stats={givenBy(thing, t)} />}
        <AbilityText t={t} thing={shown} />
        {thing.details && (
          <p class="ability-card__details" lang={textLang}>
            {thing.details}
          </p>
        )}
        <div class="ability-card__more">
          <ModeLinks t={t} state={state} thing={thing} />
          <AllNumbers title={t("allNumbers")} numbers={numbersOf(shown)} lang={textLang} />
          <History t={t} state={state} of={THING_STEPS} />
        </div>
        <SincePart t={t} state={state} since={state.compared.value?.thing} />
      </section>
      <Related t={t} state={state} kind={kind} thing={thing} />
    </>
  );
}

/** the line under the name: the price, the tree and row, or the rarity */
function aboutOf(thing: ListedThing, t: Translate, words: GameWord[]): ComponentChildren {
  if ("price" in thing) {
    const { price, priceTotal, from, sell } = thing;
    if (priceTotal <= 0) {
      return t("noPrice");
    }
    return (
      <>
        {from.length > 0 && price > 0
          ? t("priceCombine", { total: priceTotal, combine: price })
          : t("price", { total: priceTotal })}
        {sell !== undefined && (
          <span class="numbers-roles">{t("sells", { n: Math.round(sell) })}</span>
        )}
      </>
    );
  }
  if ("rarity" in thing) {
    return rarityName(thing.rarity, t, words);
  }
  if (!isCurrent(thing)) {
    return t("oldRune");
  }
  return thing.treeName ? <span lang={textLang}>{thing.treeName}</span> : t("group_shards");
}

/** the stats an item gives */
const givenBy = (item: Item, t: Translate) =>
  Object.entries(item.stats)
    .map(([id, value]) => ({ id, name: statName(id, t), amount: amountOf(id, value) }))
    .filter(({ name }) => name);

/** what an item is made of and part of, a rune's tree, and the modes that have it */
function Related({ t, state, kind, thing }: AboutProps) {
  const words = state.words.value;
  if ("rarity" in thing) {
    return <PlayedIn t={t} thing={thing} words={words} />;
  }
  if ("price" in thing) {
    const known = (ids: number[]) => ids.flatMap((id) => state.itemsById.value.get(id) ?? []);
    return (
      <>
        <Row state={state} kind={kind} title={t("madeOf")} things={known(thing.from)} />
        <Row state={state} kind={kind} title={t("partOf")} things={known(thing.to)} />
        <Row state={state} kind={kind} title={t("oneOfThese")} things={rivalsOf(state, thing)} />
        <PlayedIn t={t} thing={thing} words={words} />
      </>
    );
  }

  const own = isCurrent(thing) ? state.runes.value.filter(({ tree }) => tree === thing.tree) : [];
  return trees(own).map(({ id, title, rows }) => (
    <Row
      key={id}
      state={state}
      kind={kind}
      title={title ?? t(`group_${id}`)}
      things={rows.flat()}
    />
  ));
}

/** a longer row says little: all boots, everything a jungler can start with */
const MOST_RIVALS = 20;

/** the items that do not fit in one inventory with this one, and this one among them */
function rivalsOf(state: NumbersState, item: ListedItem) {
  const groups = (item.limits ?? []).filter(({ most }) => most === 1).map(({ group }) => group);
  const isRival = ({ limits = [] }: ListedItem) =>
    limits.some(({ group, most }) => most === 1 && groups.includes(group));

  // modes have copies of an item, by the same name
  const byName = new Map(listed(state).items.map((one) => [one.name, one]));
  byName.set(item.name, item);

  const rivals = [...byName.values()].filter(isRival);
  return rivals.length > 1 && rivals.length <= MOST_RIVALS ? rivals : [];
}

/** Row's props */
interface RowProps {
  state: NumbersState;
  kind: Kind;
  title: string;
  things: ListedThing[];
}

function Row({ state, kind, title, things }: RowProps) {
  const { key } = state.picks.value;
  if (things.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>{title}</h3>
      <div class="numbers-tiles">
        {things.map((thing, index) => (
          <PageLink
            key={`${index}`} // an item can need the same part twice
            state={state}
            to={{ kind, key: String(thing.id) }}
            class="numbers-tile"
            isCurrent={String(thing.id) === key}
          >
            <ThingTile
              lang={textLang}
              thing={{
                name: thing.name,
                icon: pictureOf(state.patch, thing.icon),
                about: "priceTotal" in thing ? thing.priceTotal : undefined,
              }}
            />
          </PageLink>
        ))}
      </div>
    </section>
  );
}

/** PlayedIn's props */
interface PlayedInProps {
  t: Translate;
  thing: Item | Augment;
  words: GameWord[];
}

/** the modes that have it, in words */
function PlayedIn({ t, thing, words }: PlayedInProps) {
  const modes = toldModes(thing, words).map((mode) => modeName(mode, t, words));
  if (modes.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>{t("playedIn")}</h3>
      <p class="numbers-modes">{nameList(modes)}</p>
    </section>
  );
}
