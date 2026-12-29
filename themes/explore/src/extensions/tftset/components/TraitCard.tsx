// A trait at a glance: its sign, how many champions each level takes, and who has it.
import type { FunctionComponent } from "preact";
import { type Trait, textLang } from "../state/files";
import { championsOf, pictureOf, stepsOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { Faces } from "./Faces";
import { PageLink } from "./PageLink";

/** TraitCard's props */
export interface TraitCardProps {
  state: SetState;
  trait: Trait;
}

/** the name leads to the trait, each face to its champion */
export const TraitCard: FunctionComponent<TraitCardProps> = ({ state, trait }) => (
  <div class="numbers-card trait-card">
    <PageLink state={state} to={{ kind: "traits", key: trait.key }} class="trait-card__name">
      <img
        src={pictureOf(state.version, trait.icon)}
        alt=""
        width={36}
        height={36}
        loading="lazy"
        class="is-sign"
      />
      <b lang={textLang}>{trait.name}</b>
      {!trait.isUnique && <span class="num">{stepsOf(trait)}</span>}
    </PageLink>
    <Faces state={state} champions={championsOf(state, trait)} />
  </div>
);

if (import.meta.env.MODE === "development") {
  TraitCard.displayName = "TraitCard";
}
