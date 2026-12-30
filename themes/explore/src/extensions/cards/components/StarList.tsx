// The stars of a champion in order: what each does and gives, what it takes, and what has to be there
// before it.
import { Fragment, type FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import type { CardsState } from "../state/cards";
import type { Champion, Star } from "../state/files";
import { kindText, langOf, regionNames } from "../state/names";
import { openedBy } from "../state/star-map";
import { CardText } from "./CardText";
import { StarPicture } from "./StarMap";
import { type Gift, giftsOf } from "./stars";

/** StarList's props */
export interface StarListProps {
  t: Translate;
  state: CardsState;
  champion: Champion;
  onPick: (node: number) => void;
}

/** the star powers, then the stars between them */
export const StarList: FunctionComponent<StarListProps> = (props) => {
  const { t, champion } = props;
  const powers = champion.constellation.filter(({ star }) => star !== null);
  const others = champion.constellation.filter(({ star }) => star === null);
  return (
    <>
      {powers.length > 0 && <Part {...props} title={t("starPowers")} stars={powers} />}
      {others.length > 0 && <Part {...props} title={t("otherStars")} stars={others} />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  StarList.displayName = "StarList";
}

function Part({ title, stars, ...props }: StarListProps & { title: string; stars: Star[] }) {
  return (
    <section class="numbers-group">
      <h3>
        {title}
        <span class="num">{stars.length}</span>
      </h3>
      <ol class="star-list">
        {stars.map((star) => (
          <StarItem key={star.node} {...props} star={star} />
        ))}
      </ol>
    </section>
  );
}

/** the picked one stands out, and comes into sight */
function StarItem({ t, state, champion, onPick, star }: StarListProps & { star: Star }) {
  const item = useRef<HTMLLIElement>(null);
  const isPicked = state.star.value === star.node;
  useEffect(() => {
    if (isPicked) {
      const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
      item.current?.scrollIntoView({
        block: "nearest",
        behavior: isStill ? "instant" : "smooth",
      });
    }
  }, [isPicked]);

  // a star power has the name of the power it gives: that name leads to it
  const gifts = giftsOf(state, star).filter(({ thing }) => thing.name);
  const same = gifts.find(({ thing }) => thing.name === star.name);
  return (
    <li ref={item} class={isPicked ? "numbers-card star-item is-picked" : "numbers-card star-item"}>
      <StarPicture state={state} star={star} />
      <div>
        <h4 lang={langOf(state, star.name)}>
          {same ? (
            <PageLink state={state} to={{ kind: same.kind, key: same.thing.id }}>
              {star.name}
            </PageLink>
          ) : (
            star.name
          )}
        </h4>
        <p class="star-item__price num">{priceOf(star)}</p>
        <CardText t={t} state={state} text={star} />
        <GiftLinks state={state} gifts={gifts.filter((gift) => gift !== same)} />
        <Before t={t} state={state} champion={champion} onPick={onPick} star={star} />
      </div>
    </li>
  );

  function priceOf({ price }: Star) {
    if (price.length === 0) {
      return t("priceUnknown");
    }
    return price
      .map(({ currency, region, amount }) => {
        const from = region ? ` (${regionNames(state, [region])})` : "";
        return `${kindText(t, state, "price", currency)}${from} ×${amount.toLocaleString(window.CD.lang)}`;
      })
      .join(" + ");
  }
}

/** the stars of which one has to be there first: "After 1 Rally or 2 Most Wanted" */
function Before({ t, state, champion, onPick, star }: StarListProps & { star: Star }) {
  const { constellation } = champion;
  const before = openedBy(constellation, star.node).flatMap((node) =>
    constellation.filter((one) => one.node === node),
  );
  if (before.length === 0) {
    return null;
  }
  const { lang } = window.CD;
  const either = new Intl.ListFormat(lang, { type: "disjunction" });
  const parts = either.formatToParts(before.map(({ node }) => String(node)));
  const starOf = (node: string) => before.find((one) => String(one.node) === node);

  return (
    <p class="star-item__before">
      {`${t("after")} `}
      {parts.map(({ type, value }, index) => {
        const one = type === "element" ? starOf(value) : undefined;
        return one ? (
          <button key={value} type="button" onClick={() => onPick(one.node)}>
            {one.star && <b class="num">{one.star}</b>}
            <span lang={langOf(state, one.name)}>{one.name}</span>
          </button>
        ) : (
          <Fragment key={`${index} ${value}`}>{value}</Fragment>
        );
      })}
    </p>
  );
}

/** Gifts' props */
interface GiftsProps {
  state: CardsState;
  given: Parameters<typeof giftsOf>[1];
}

/** the powers, items and relics by name; nothing when there are none */
export function Gifts({ state, given }: GiftsProps) {
  const gifts = giftsOf(state, given).filter(({ thing }) => thing.name);
  return <GiftLinks state={state} gifts={gifts} />;
}

function GiftLinks({ state, gifts }: { state: CardsState; gifts: Gift[] }) {
  if (gifts.length === 0) {
    return null;
  }
  return (
    <p class="gift-links">
      {gifts.map(({ kind, thing }) => (
        <PageLink
          key={thing.id}
          state={state}
          to={{ kind, key: thing.id }}
          lang={langOf(state, thing.name)}
        >
          {thing.name}
        </PageLink>
      ))}
    </p>
  );
}
