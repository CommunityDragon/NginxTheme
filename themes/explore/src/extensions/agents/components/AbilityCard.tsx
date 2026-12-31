// An ability: its sign, its name, the key players press at first, what it does, and its numbers.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { partOf } from "../../../lib/list-address";
import { abilitySoundsUrl, hasSoundLists } from "../../../lib/sounds-url";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import { abilityFacts } from "../state/facts";
import type { Ability } from "../state/files";
import { langOf } from "../state/library";
import { FactRows } from "./FactRows";

/** AbilityCard's props */
export interface AbilityCardProps {
  t: Translate;
  state: AgentsState;
  ability: Ability;
}

/** a link to the ability scrolls to it */
export const AbilityCard: FunctionComponent<AbilityCardProps> = ({ t, state, ability }) => {
  const { slot, name, description, picture } = ability;
  const card = useRef<HTMLElement>(null);
  const isAsked = state.part.value === partOf("ability", slot);
  useLayoutEffect(() => {
    if (isAsked) {
      card.current?.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, []);

  const source = pictureOf(state.version, picture, 320);
  return (
    <article
      class={isAsked ? "numbers-card ability-card is-asked" : "numbers-card ability-card"}
      ref={card}
    >
      <header class="ability-card__header">
        {state.hasPictures &&
          (source ? <img src={source} alt="" /> : <span class="ability-card__blank" />)}
        <h4 lang={langOf(state, name)}>{name}</h4>
        <kbd>{slot === "passive" ? t("passive") : slot}</kbd>
      </header>
      <p class="about-text" lang={langOf(state, description)}>
        {description}
      </p>
      <FactRows facts={abilityFacts(t, ability)} />
      {hasSoundLists(state.version) && (
        <a
          class="chip ability-card__sounds"
          href={abilitySoundsUrl(state.version, state.picks.value.key, slot)}
        >
          {t("sounds")}
        </a>
      )}
    </article>
  );
};

if (import.meta.env.MODE === "development") {
  AbilityCard.displayName = "AbilityCard";
}
