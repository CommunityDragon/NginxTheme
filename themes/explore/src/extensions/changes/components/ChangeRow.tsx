// One change: what it is, and what it was and is now.
import type { FunctionComponent } from "preact";
import { BeforeAfter } from "../../../components/BeforeAfter";
import { TextDiff } from "../../../components/TextDiff";
import type { Translate } from "../../../lib/dict";
import type { Change, Text, Thing, Value } from "../state/files";
import { isRounds, roundsOf } from "../state/match-rules";
import { modeName, nameLang, nameOf } from "../state/names";
import { basisOf, everyLevel, labelOf, written } from "../state/values";
import { ChangedSentence } from "./ChangedSentence";

/** ChangeRow's props */
export interface ChangeRowProps {
  t: Translate;
  change: Change;
  /** a text that was written anew shows both versions, not each word that differs */
  hasVersions?: boolean;
}

/** the label and both sides; a text is one sentence with its words marked */
export const ChangeRow: FunctionComponent<ChangeRowProps> = ({ t, change, hasVersions }) => {
  const basis = basisOf(change, t);
  const label = (
    <>
      {labelOf(change, t)}
      {basis && <span class="change__basis">{basis}</span>}
      {change.mode && <span class="change__mode">{modeName(change.mode, t)}</span>}
    </>
  );
  if (SENTENCES.test(change.what) || isRounds(change)) {
    const Sentence = hasVersions ? ChangedSentence : TextDiff;
    return (
      <div class="change change--text">
        <dt>{label}</dt>
        <dd>
          <Sentence t={t} {...sentencesOf(change, t)} />
        </dd>
      </div>
    );
  }
  return (
    <BeforeAfter
      label={label}
      from={<Side t={t} change={change} side={change.from} isOld />}
      to={<Side t={t} change={change} side={change.to} />}
      arrow={t("to")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  ChangeRow.displayName = "ChangeRow";
}

/** both sentences, and their language when it is not the page's */
function sentencesOf(change: Change, t: Translate) {
  const from = change.from as Text | null;
  const to = change.to as Text | null;
  return isRounds(change)
    ? { from: roundsOf(from, t), to: roundsOf(to, t) }
    : { from: nameOf(from ?? {}), to: nameOf(to ?? {}), lang: nameLang(to ?? from ?? {}) };
}

/** Side's props */
interface SideProps extends ChangeRowProps {
  side: Value;
  isOld?: boolean;
}

/** what is read, with its different words marked */
const SENTENCES = /^(?:text|story|levelUp)$/;
/** what is a list of names: "Rod + Tear", "Quick Attack, Fearsome" */
const LISTS = /^(?:recipe|traits|deck|regions|tribes|keywords)$/;
const ADDED_UP = /^(?:recipe|traits)$/;
/** what is a word: "Gold" */
const WORDS = /^(?:role|tier|name|title|key|type|rarity|playStyle)$/;

/** numbers, the parts of a recipe, a word, or that there was nothing */
function Side({ t, change, side, isOld }: SideProps) {
  const isEmpty = side === null || (Array.isArray(side) && side.length === 0);
  if (isEmpty) {
    return <span class="change__none">{t(isOld ? "wasNone" : "isNone")}</span>;
  }
  if (LISTS.test(change.what)) {
    return <>{namesOf(side as Thing[], ADDED_UP.test(change.what) ? " + " : ", ")}</>;
  }
  if (WORDS.test(change.what)) {
    return <>{nameOf(side as Text)}</>;
  }
  return <span title={everyLevel(change, side) || undefined}>{written(change, side)}</span>;
}

/** cards of a deck have how many there are of them in front */
const namesOf = (parts: Thing[], between: string) =>
  parts
    .map(({ name, count }) => (count ? `${count}× ${nameOf(name)}` : nameOf(name)))
    .join(between);
