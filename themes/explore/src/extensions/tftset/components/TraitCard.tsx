// A trait at a glance: its sign, how many champions each level takes, and who has it.
import type { FunctionComponent } from "preact";
import { COST_COLORS } from "../../../lib/tft-costs";
import { type Trait, textLang } from "../state/files";
import { championsOf, pictureOf, stepsOf } from "../state/lists";
import type { SetState } from "../state/tftset";
import { PageLink } from "./PageLink";

/** TraitCard's props */
export interface TraitCardProps {
  state: SetState;
  trait: Trait;
}

/** every face is a link of its own */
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
    <div class="trait-card__champions">
      {championsOf(state, trait).map(({ key, name, icon, cost }) => (
        <PageLink key={key} state={state} to={{ kind: "champions", key }} title={name}>
          <img
            src={pictureOf(state.version, icon)}
            alt={name}
            width={34}
            height={34}
            loading="lazy"
            style={{ borderColor: COST_COLORS[cost] }}
          />
        </PageLink>
      ))}
    </div>
  </div>
);

if (import.meta.env.MODE === "development") {
  TraitCard.displayName = "TraitCard";
}
