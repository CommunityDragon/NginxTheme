// The rules of a match in numbers (?show=rules): money, rounds, the spike, the shields, and what every other mode
// does in another way.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import type { Stat } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { spelledOut } from "../../../lib/words";
import type { AgentsState } from "../state/agents";
import { ruleFacts, shieldFacts } from "../state/facts";
import type { Thing } from "../state/files";
import { langOf, thingOf } from "../state/library";
import type { ModeRules, Rules } from "../state/number-files";
import { FactRows } from "./FactRows";

/** RulesPage's props */
export interface RulesPageProps {
  t: Translate;
  state: AgentsState;
}

/** as many cards as a match has, until the file is there */
const BLANKS = ["money", "rounds", "spike", "player"];

/** those of a normal match first */
export const RulesPage: FunctionComponent<RulesPageProps> = ({ t, state }) => {
  const rules = state.rules.value;
  if (!rules || state.status.value !== "done") {
    return (
      <div class="button-cards" aria-busy>
        {BLANKS.map((card) => (
          <div key={card} class="numbers-card rules-blank" />
        ))}
      </div>
    );
  }

  return (
    <>
      <div class="button-cards">
        <RuleCard title={t("money")} facts={ruleFacts(t, "money", rules.money)} />
        <RuleCard title={t("rounds")} facts={ruleFacts(t, "rounds", rules.rounds)} />
        <RuleCard title={t("spike")} facts={ruleFacts(t, "spike", rules.spike)} />
        <RuleCard title={t("player")} facts={playerFacts(t, rules)} />
      </div>
      <ThingRules
        title={t("shields")}
        cards={rules.shields.map((shield) => ({
          kind: "shields",
          id: shield.id,
          facts: shieldFacts(t, shield),
        }))}
        state={state}
      />
      <ThingRules
        title={t("otherModes")}
        about={t("modesAbout")}
        cards={rules.modes.map((mode) => ({
          kind: "modes",
          id: mode.id,
          facts: modeFacts(t, mode),
        }))}
        state={state}
      />
      <PageLink state={state} to={{ kind: "patches", key: "" }} class="btn">
        {t("all_patches")}
      </PageLink>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  RulesPage.displayName = "RulesPage";
}

const playerFacts = (t: Translate, { health, speed, ultimatePoints }: Rules): Stat[] => [
  { id: "health", name: t("n_health"), value: String(health) },
  ...ruleFacts(t, "speed", speed),
  ...ruleFacts(t, "ultimatePoints", ultimatePoints),
];

const modeFacts = (t: Translate, { rounds, money, ultimatePoints }: ModeRules): Stat[] => [
  ...ruleFacts(t, "rounds", rounds),
  ...ruleFacts(t, "money", money),
  ...ruleFacts(t, "ultimatePoints", ultimatePoints),
];

function RuleCard({ title, facts }: { title: string; facts: Stat[] }) {
  return (
    <section class="numbers-card">
      <header class="button-card__header">
        <h3>{title}</h3>
      </header>
      <FactRows facts={facts} />
    </section>
  );
}

/** ThingRules' props */
interface ThingRulesProps {
  title: string;
  about?: string;
  cards: { kind: "shields" | "modes"; id: string; facts: Stat[] }[];
  state: AgentsState;
}

/** the shields or the modes, each of which has a page of its own */
function ThingRules({ title, about, cards, state }: ThingRulesProps) {
  return (
    <section class="numbers-group">
      <h3>{title}</h3>
      {about && <p class="about-text group-about">{about}</p>}
      <div class="button-cards is-small">
        {cards.map(({ kind, id, facts }) => (
          <section key={id} class="numbers-card">
            <ThingHead state={state} kind={kind} id={id} thing={thingOf(state, kind, id)} />
            <FactRows facts={facts} />
          </section>
        ))}
      </div>
    </section>
  );
}

/** ThingHead's props */
interface ThingHeadProps {
  state: AgentsState;
  kind: "shields" | "modes";
  id: string;
  /** none for one that has only rules */
  thing?: Thing & { icon?: string | null };
}

function ThingHead({ state, kind, id, thing }: ThingHeadProps) {
  const name = thing?.name || spelledOut(id);
  const icon = pictureOf(state.version, thing?.icon ?? null, 80);
  return (
    <header class="button-card__header">
      {state.hasPictures && (
        <span class="agent-role__sign">
          {icon && <img src={icon} alt="" width={26} height={26} loading="lazy" />}
        </span>
      )}
      <h4 lang={langOf(state, name)}>
        {thing ? (
          <PageLink state={state} to={{ kind, key: id }} class="owner-link">
            {name}
          </PageLink>
        ) : (
          name
        )}
      </h4>
    </header>
  );
}
