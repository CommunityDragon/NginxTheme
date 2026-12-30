// Things of one kind under a heading, as tiles.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { ThingTile } from "../../../components/ThingTile";
import type { Translate } from "../../../lib/dict";
import { COST_COLORS } from "../../../lib/tft-costs";
import type { Kind } from "../state/address";
import { givenBy } from "../state/amounts";
import type { Champion, Item, Trait } from "../state/files";
import { championsOf, pictureOf, traitNames } from "../state/lists";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";
import { lookOf } from "./signs";

/** TileGroup's props */
export interface TileGroupProps {
  t: Translate;
  state: SetState;
  title: string;
  kind: Kind;
  things: (Champion | Item | Trait)[];
}

/** a champion with its traits and a lock when it has to be unlocked, an item with its stats, a trait with its champions; nothing when there are
 *  none */
export const TileGroup: FunctionComponent<TileGroupProps> = (props) => {
  const { t, state, title, kind, things } = props;
  if (things.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {title}
        <span class="num">{things.length}</span>
      </h3>
      <div class="numbers-tiles">
        {things.map((thing, index) => (
          <PageLink
            key={`${index}`} // an item can need the same part twice
            state={state}
            to={{ kind, key: thing.key }}
            class="numbers-tile is-two-line"
            title={("unlock" in thing && thing.unlock?.description) || undefined}
          >
            <ThingTile
              lang={state.textLang}
              thing={{
                name: thing.name,
                icon: pictureOf(state.version, thing.icon),
                look: lookOf(kind),
                about: aboutOf(thing),
                ring: "cost" in thing ? COST_COLORS[thing.cost] : undefined,
              }}
            />
            {"unlock" in thing && thing.unlock && <Icon name="lock" class="sm" />}
          </PageLink>
        ))}
      </div>
    </section>
  );

  function aboutOf(thing: Champion | Item | Trait) {
    if ("cost" in thing) {
      return traitNames(state, thing.traits).join(", ");
    }
    if ("levels" in thing) {
      return championsOf(state, thing)
        .map(({ name }) => name)
        .join(", ");
    }
    return givenBy(thing, t)
      .map(({ name, amount }) => `${amount} ${name}`)
      .join(", ");
  }
};

if (import.meta.env.MODE === "development") {
  TileGroup.displayName = "TileGroup";
}
