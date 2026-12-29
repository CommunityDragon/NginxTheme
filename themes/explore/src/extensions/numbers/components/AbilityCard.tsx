// One ability: its rank, what casting it takes, its text with the numbers worked out, and everything
// its file has. What the same key does in another form follows below.
import type { FunctionComponent } from "preact";
import { AllNumbers } from "../../../components/AllNumbers";
import type { Translate } from "../../../lib/dict";
import { abilityId } from "../../../lib/numbers-url";
import { type Ability, inMode, numbersOf, textLang } from "../state/files";
import { pictureOf } from "../state/lists";
import { USUAL_MODE } from "../state/modes";
import type { NumbersState } from "../state/numbers";
import { formsOf, questionsOf, type Setup, usualAnswer, wearerOf } from "../state/wearer";
import { highestRank } from "../state/work-out";
import { AbilityText } from "./AbilityText";
import { CastFacts } from "./CastFacts";
import { History } from "./History";
import { ModeLinks } from "./ModeLinks";
import { NumberField } from "./NumberField";
import { SincePart } from "./SincePart";

/** AbilityCard's props */
export interface AbilityCardProps {
  t: Translate;
  state: NumbersState;
  ability: Ability;
  setup: Setup;
}

/** the rank goes up with the level until one is picked by hand */
export const AbilityCard: FunctionComponent<AbilityCardProps> = ({ t, state, ability, setup }) => {
  const { slot, ranks } = ability;
  const rank = state.ranks.value[slot] ?? highestRank(slot, ranks, setup.level);
  return (
    <section class="numbers-card ability-card" id={abilityId(slot)}>
      {formsOf(ability).map((form, index) => (
        <div key={form.spell} class="ability-card__form">
          <div class="ability-card__header">
            <img
              src={pictureOf(state.patch, form.icon)}
              alt=""
              width={44}
              height={44}
              loading="lazy"
            />
            <h3 lang={textLang}>{form.name}</h3>
            <kbd>{form.slot === "P" ? t("passive") : form.slot}</kbd>
            {index === 0 && ranks > 1 && (
              <Ranks t={t} state={state} slot={slot} ranks={ranks} rank={rank} />
            )}
          </div>
          <Form t={t} state={state} ability={form} setup={setup} rank={rank} />
        </div>
      ))}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  AbilityCard.displayName = "AbilityCard";
}

/** Ranks' props */
interface RanksProps {
  t: Translate;
  state: NumbersState;
  slot: string;
  ranks: number;
  rank: number;
}

function Ranks({ t, state, slot, ranks, rank }: RanksProps) {
  return (
    <div class="tabs ability-card__ranks" role="group" aria-label={t("rank")}>
      {Array.from({ length: ranks }, (_, index) => index + 1).map((one) => (
        <button
          key={one}
          type="button"
          class={one === rank ? "on num" : "num"}
          aria-pressed={one === rank}
          title={t("rankN", { rank: one })}
          onClick={() => {
            state.ranks.value = { ...state.ranks.value, [slot]: one };
          }}
        >
          {one}
        </button>
      ))}
    </div>
  );
}

/** what an ability costs and does, in the picked mode */
function Form({ t, state, ability, setup, rank }: AbilityCardProps & { rank: number }) {
  const mode = state.mode.value;
  const shown = mode === USUAL_MODE ? ability : inMode(ability, mode);
  const wearer = wearerOf(ability.spell, setup, Math.min(rank, ability.ranks), ability.ranks);
  const questions = questionsOf(ability.spell, shown);

  return (
    <>
      <CastFacts
        t={t}
        ability={ability}
        rank={wearer.rank}
        haste={setup.stats.abilityHaste.total}
      />
      <AbilityText t={t} thing={shown} wearer={wearer} />
      {ability.details && (
        <p class="ability-card__details" lang={textLang}>
          {ability.details}
        </p>
      )}

      {questions.length > 0 && (
        <div class="numbers-fields">
          {questions.map(({ name, key }) => (
            <NumberField
              key={key}
              label={t(`ask_${name}`)}
              value={setup.given[key] ?? usualAnswer(name)}
              onChange={(value) => {
                state.given.value = { ...state.given.value, [key]: value };
              }}
            />
          ))}
        </div>
      )}
      <div class="ability-card__more">
        <ModeLinks t={t} state={state} thing={ability} />
        <AllNumbers title={t("allNumbers")} numbers={numbersOf(shown)} lang={textLang} />
        <History t={t} state={state} of={ability.spell} anchor={abilityId(ability.slot)} />
      </div>
      <SincePart
        t={t}
        state={state}
        since={state.compared.value?.champion?.abilities.get(ability.spell)}
      />
    </>
  );
}
