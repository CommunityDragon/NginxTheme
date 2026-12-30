// What is different about a champion's stats, an ability or a thing between two patches: its numbers
// before and after, and its texts with what is new marked.
import type { FunctionComponent } from "preact";
import { BeforeAfter } from "../../../components/BeforeAfter";
import { TextDiff } from "../../../components/TextDiff";
import type { Translate } from "../../../lib/dict";
import { statName } from "../state/names";
import type { Difference, Since } from "../state/since";

/** Differences' props */
export interface DifferencesProps {
  t: Translate;
  since: Since;
  /** the texts' lang attribute when they are not in the page's language */
  lang?: string;
  /** only the words around what is different */
  isShort?: boolean;
}

/** nothing for what is the same */
export const Differences: FunctionComponent<DifferencesProps> = ({ t, since, lang, isShort }) => {
  const { rows, shop, other } = since;
  const texts = [since.text, since.details].filter((text) => text !== undefined);
  return (
    <>
      {shop && <p>{t(shop === "in" ? "inShop" : "notInShop")}</p>}
      <Rows t={t} rows={rows} lang={lang} />
      {texts.map(({ from, to }) => (
        <TextDiff key={to} from={from} to={to} lang={lang} isShort={isShort} />
      ))}
      {other && (
        <p>
          {t("before")} <b lang={lang}>{other.name}</b>
          <br />
          <span lang={lang}>{other.text}</span>
        </p>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  Differences.displayName = "Differences";
}

const NONE = "–";

/** what has a label of its own; the others are stats */
const LABELS: Record<string, string> = {
  cooldown: "cooldown",
  recharge: "recharge",
  charges: "charges",
  range: "range",
  cost: "cost",
  price: "cost",
  name: "name",
  rarity: "rarity",
  parts: "madeOf",
  castTime: "castTime",
  channel: "channel",
  missileSpeed: "missileSpeed",
  windup: "windup",
  attackMissileSpeed: "attackMissileSpeed",
};

/** rows whose words are the game's; a cost has numbers too */
const IN_ITS_WORDS = /^(?:cost|name|parts)$/;

/** what a number is called; "" for a stat nobody has a word for */
export function nameOfNumber(
  { what, isPerLevel, words }: Pick<Difference, "what" | "isPerLevel" | "words">,
  t: Translate,
) {
  if (words !== undefined) {
    return words;
  }
  if (what in LABELS) {
    return t(LABELS[what]);
  }
  return isPerLevel ? t("perLevel", { stat: statName(what, t) }) : statName(what, t);
}

/** a row for each number; those of stats nobody has a word for are left out */
function Rows({ t, rows, lang }: { t: Translate; rows: Difference[]; lang?: string }) {
  const named = rows
    .map((row) => ({ ...row, label: nameOfNumber(row, t) }))
    .filter(({ label }) => label !== "");
  if (named.length === 0) {
    return null;
  }

  const shownAs = (what: string, value: string) => {
    if (value === "") {
      return NONE;
    }
    if (what === "rarity") {
      return t(`group_${value}`);
    }
    const isWords = IN_ITS_WORDS.test(what);
    return isWords ? (
      <span class={what === "cost" ? undefined : "change__words"} lang={lang}>
        {value}
      </span>
    ) : (
      value
    );
  };

  return (
    <dl>
      {named.map(({ what, isPerLevel, words, label, from, to }, index) => (
        <BeforeAfter
          key={`${what}${isPerLevel ?? ""}${index}`}
          label={words === undefined ? label : <span lang={lang}>{words}</span>}
          from={shownAs(what, from)}
          to={shownAs(what, to)}
          arrow={t("to")}
        />
      ))}
    </dl>
  );
}
