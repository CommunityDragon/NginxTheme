// One change: what it is, and what it was and is now.
import type { FunctionComponent } from "preact";
import { everyLevel, written } from "../lib/changed-numbers";
import type { Change, Text, Thing, Value } from "../lib/changes/files";
import { isMatchNumber, labelLang, matchValue } from "../lib/changes/match-numbers";
import { isRounds, roundsOf } from "../lib/changes/match-rules";
import { modeName, nameLang, nameOf, rarityName } from "../lib/changes/names";
import { sentencePairs } from "../lib/changes/sentence-pairs";
import { isSentence, isText, isThings } from "../lib/changes/value-shapes";
import { basisOf, labelOf } from "../lib/changes/values";
import type { Translate } from "../lib/dict";
import { BeforeAfter } from "./BeforeAfter";
import { ChangedSentence } from "./ChangedSentence";
import { TextDiff } from "./TextDiff";

/** ChangeRow's props */
export interface ChangeRowProps {
  t: Translate;
  change: Change;
}

/** the label and both sides; a text is one sentence with its words marked */
export const ChangeRow: FunctionComponent<ChangeRowProps> = ({ t, change }) => {
  const basis = basisOf(change, t);
  const label = (
    <>
      {labelLang(change, t) ? (
        <span lang={labelLang(change, t)}>{labelOf(change, t)}</span>
      ) : (
        labelOf(change, t)
      )}
      {basis && <span class="change__basis">{basis}</span>}
      {change.mode && <span class="change__mode">{modeName(change.mode, t)}</span>}
    </>
  );

  if (isRounds(change)) {
    return (
      <div class="change change--text">
        <dt>{label}</dt>
        <dd>
          <TextDiff
            from={roundsOf(change.from as Text | null, t)}
            to={roundsOf(change.to as Text | null, t)}
          />
        </dd>
      </div>
    );
  }

  if (isSentence(change)) {
    return (
      <div class="change change--text">
        <dt>{label}</dt>
        <dd>
          <Sentences t={t} change={change} />
        </dd>
      </div>
    );
  }

  if (isEmpty(change.from) || isEmpty(change.to)) {
    return (
      <div class="change">
        <dt>{label}</dt>
        <dd>
          <OneSide t={t} change={change} />
        </dd>
      </div>
    );
  }

  return (
    <BeforeAfter
      label={label}
      from={<Side t={t} change={change} side={change.from} />}
      to={<Side t={t} change={change} side={change.to} />}
      arrow={t("to")}
    />
  );
};

if (import.meta.env.MODE === "development") {
  ChangeRow.displayName = "ChangeRow";
}

/** each line beside what it was; their language is told when it is not the page's */
function Sentences({ t, change }: ChangeRowProps) {
  const from = change.from as Text | null;
  const to = change.to as Text | null;
  const lang = nameLang(to ?? from ?? {});
  return sentencePairs(nameOf(from ?? {}), nameOf(to ?? {})).map((pair) => (
    <ChangedSentence key={`${pair.from}/${pair.to}`} t={t} {...pair} lang={lang} />
  ));
}

const isEmpty = (side: Value) => side === null || (Array.isArray(side) && side.length === 0);

/** "New 30%" or "Removed 25%": an arrow would read as if a number went up from nothing */
function OneSide({ t, change }: ChangeRowProps) {
  const isNew = isEmpty(change.from);
  return (
    <>
      <span class={`change__fate is-${isNew ? "added" : "removed"}`}>
        {t(isNew ? "part_added" : "part_removed")}
      </span>
      <span class={`${isNew ? "change__new" : "change__old"} num`}>
        <Side t={t} change={change} side={isNew ? change.to : change.from} />
      </span>
    </>
  );
}

/** Side's props */
interface SideProps {
  t: Translate;
  change: Change;
  side: Value;
}

/** "Rod + Tear", while the others are lists: "Quick Attack, Fearsome" */
const ADDED_UP = /^(?:recipe|traits)$/;

/** the parts of a recipe, a word, or numbers */
function Side({ t, change, side }: SideProps) {
  if (isMatchNumber(change, t)) {
    return <>{matchValue(change, side, t)}</>;
  }
  if (isThings(side)) {
    return <>{namesOf(side, ADDED_UP.test(change.what) ? " + " : ", ")}</>;
  }
  if (isText(side)) {
    return <>{change.what === "rarity" ? rarityName(side, t) : nameOf(side)}</>;
  }
  return <span title={everyLevel(change, side) || undefined}>{written(change, side)}</span>;
}

/** cards of a deck have how many there are of them in front */
const namesOf = (parts: Thing[], between: string) =>
  parts
    .map(({ name, count }) => (count ? `${count}× ${nameOf(name)}` : nameOf(name)))
    .join(between);
