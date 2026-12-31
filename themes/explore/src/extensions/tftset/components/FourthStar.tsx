// What takes a champion to its fourth star, in the game's words: hardly any match has one.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { Champion } from "../state/files";
import { type NamedWay, WITH_FOURTH, waysOf } from "../state/fourth-star";
import { pictureOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";
import { lookOf } from "./signs";

/** FourthStar's props */
export interface FourthStarProps {
  t: Translate;
  state: SetState;
  /** those whose numbers show */
  champions: Champion[];
}

/** it stays whichever star is picked, so that nothing moves; nothing for champions without one */
export const FourthStar: FunctionComponent<FourthStarProps> = ({ t, state, champions }) =>
  waysOf(champions).map((way) => (
    <p key={`${way.to.key}/${way.units}`} class="fourth-star">
      <span role="img" aria-label={t("starsN", { n: WITH_FOURTH })}>
        {"★".repeat(WITH_FOURTH)}
      </span>
      <Thing state={state} way={way} />
      <span lang={state.textLang}>{way.description}</span>
    </p>
  ));

if (import.meta.env.MODE === "development") {
  FourthStar.displayName = "FourthStar";
}

/** the trait with how many it takes, the item or the augment */
function Thing({ state, way: { to, units } }: { state: SetState; way: NamedWay }) {
  const thing = to.kind === "champions" ? undefined : state.byKey[to.kind].value.get(to.key);
  if (!thing) {
    return null;
  }
  const level = "levels" in thing && thing.levels.find((one) => one.units === units);
  return (
    <PageLink state={state} to={to} class="fourth-star__way">
      <img
        src={pictureOf(state.version, thing.icon)}
        alt=""
        width={20}
        height={20}
        class={lookOf(to.kind, "tier" in thing ? thing.tier : undefined)}
      />
      <b lang={state.textLang}>{thing.name}</b>
      {units && (
        <span class="num">
          {units}
          {level && level.counts === "stars" && "★"}
        </span>
      )}
    </PageLink>
  );
}
