// How likely a champion turns up: what it is looked for with on one side, the chances on the other.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { COST_COLORS } from "../../../lib/tft-costs";
import { chanceText } from "../state/amounts";
import { chanceInShop, chancesToFind, MOST_COPIES } from "../state/chances";
import { textLang } from "../state/files";
import { pictureOf, priceOfChampion } from "../state/lists";
import { limitsFor, poolOf, type Roll, shopsFor } from "../state/roll";
import type { Rules } from "../state/rules";
import type { SetState } from "../state/tftset";
import { ShopCard } from "./ShopCard";
import { Stepper } from "./Stepper";

/** RollCard's props */
export interface RollCardProps {
  t: Translate;
  state: SetState;
  rules: Rules;
}

/** as high with a champion as without one */
export const RollCard: FunctionComponent<RollCardProps> = ({ t, state, rules }) => (
  <ShopCard title={t("chanceToFind")} part="roll">
    <div class="roll">
      <div class="roll__fields">
        <Sought t={t} state={state} />
        <Fields t={t} state={state} rules={rules} />
      </div>
      <Chances t={t} state={state} rules={rules} />
    </div>
  </ShopCard>
);

if (import.meta.env.MODE === "development") {
  RollCard.displayName = "RollCard";
}

/** the champion, which opens the list of all */
function Sought({ t, state }: Omit<RollCardProps, "rules">) {
  const champion = state.sought.value;
  return (
    <button
      type="button"
      class="roll__champion"
      aria-haspopup="dialog"
      title={t("pickChampion")}
      onClick={state.openPicker}
    >
      <span class="roll__picture">
        {champion ? (
          <img
            src={pictureOf(state.version, champion.icon)}
            alt=""
            width={44}
            height={44}
            style={{ borderColor: COST_COLORS[champion.cost] }}
          />
        ) : (
          <Icon name="plus" />
        )}
      </span>
      <span class="roll__name">
        <b lang={champion && textLang}>{champion?.name ?? t("pickChampion")}</b>
        {champion && <small>{t("gold", { n: priceOfChampion(champion) })}</small>}
      </span>
      <Icon name="down" class="sm" />
    </button>
  );
}

function Fields({ t, state, rules }: RollCardProps) {
  const champion = state.sought.value;
  const roll = state.roll.value;
  const limits = state.limits.value ?? limitsFor(rules, undefined, []);
  const field = (name: keyof Roll) => ({
    t,
    value: roll[name],
    limits: limits[name],
    onChange: (value: number) => state.setRoll({ [name]: value }),
  });
  const ofAll = (name: "taken" | "others") => t("ofAll", { n: champion ? limits[name].most : "–" });

  return (
    <>
      <Stepper label={t("level")} {...field("level")} />
      <Stepper label={t("taken")} about={ofAll("taken")} {...field("taken")} />
      <Stepper label={t("othersTaken")} about={ofAll("others")} {...field("others")} />
      <Stepper
        label={t("goldForShops")}
        about={t("nShops", { n: shopsFor(roll, rules) })}
        {...field("gold")}
      />
    </>
  );
}

const NO_CHANCES: undefined[] = Array.from({ length: MOST_COPIES });

/** a bar for one copy, two copies … nine */
function Chances({ t, state, rules }: RollCardProps) {
  const champion = state.sought.value;
  const roll = state.roll.value;
  const pool = champion && poolOf(roll, champion, { rules, champions: state.champions.value });
  const chances = pool ? chancesToFind(pool, shopsFor(roll, rules)) : NO_CHANCES;

  return (
    <div class="roll__chances" style={champion && { "--cost": COST_COLORS[champion.cost] }}>
      <h4>{t("findAtLeast")}</h4>
      <ol class="chance-bars">
        {chances.map((chance, index) => (
          <li key={`${index}`}>
            <span class="num">{index + 1}</span>
            <i style={{ "--share": chance ?? 0 }} />
            <b class="num">{chance === undefined ? "–" : chanceText(chance)}</b>
          </li>
        ))}
      </ol>
      <p>
        {t("inOneShop")}
        <b class="num">{pool ? chanceText(chanceInShop(pool)) : "–"}</b>
      </p>
    </div>
  );
}
