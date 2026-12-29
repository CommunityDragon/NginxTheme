// One change: what it is, and what it was and is now.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { wordDiff } from "../../../lib/word-diff";
import type { Change, Text, Thing, Value } from "../state/files";
import { modeName, nameLang, nameOf } from "../state/names";
import { basisOf, everyLevel, labelOf, written } from "../state/values";

/** ChangeRow's props */
export interface ChangeRowProps {
  t: Translate;
  change: Change;
}

/** the label and both sides; a text is one sentence with its words marked */
export const ChangeRow: FunctionComponent<ChangeRowProps> = ({ t, change }) => {
  const basis = basisOf(change, t);
  return (
    <div class={change.what === "text" ? "change change--text" : "change"}>
      <dt>
        {labelOf(change, t)}
        {basis && <span class="change__basis">{basis}</span>}
        {change.mode && <span class="change__mode">{modeName(change.mode, t)}</span>}
      </dt>
      <dd>
        {change.what === "text" ? (
          <TextChange from={change.from as Text | null} to={change.to as Text | null} />
        ) : (
          <>
            <Side t={t} change={change} side={change.from} isOld />
            <svg class="i sm change__arrow" viewBox="0 0 24 24" role="img" aria-label={t("to")}>
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
            <Side t={t} change={change} side={change.to} />
          </>
        )}
      </dd>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ChangeRow.displayName = "ChangeRow";
}

/** Side's props */
interface SideProps extends ChangeRowProps {
  side: Value;
  isOld?: boolean;
}

/** what is a list of names: "Rod + Tear" */
const LISTS = /^(?:recipe|traits)$/;
/** what is a word: "Gold" */
const WORDS = /^(?:role|tier)$/;

/** numbers, the parts of a recipe, a word, or that there was nothing */
function Side({ t, change, side, isOld }: SideProps) {
  const isEmpty = side === null || (Array.isArray(side) && side.length === 0);
  if (isEmpty) {
    return <span class="change__none">{t(isOld ? "wasNone" : "isNone")}</span>;
  }
  const className = isOld ? "change__old num" : "change__new num";
  if (LISTS.test(change.what)) {
    return <span class={className}>{namesOf(side as Thing[])}</span>;
  }
  if (WORDS.test(change.what)) {
    return <span class={className}>{nameOf(side as Text)}</span>;
  }
  return (
    <span class={className} title={everyLevel(change, side) || undefined}>
      {written(change, side)}
    </span>
  );
}

const namesOf = (parts: Thing[]) => parts.map(({ name }) => nameOf(name)).join(" + ");

const VARIABLE = /(@[^@\s]+@)/;

/** the new sentence with what is gone crossed out */
function TextChange({ from, to }: { from: Text | null; to: Text | null }) {
  const pieces = wordDiff(nameOf(from ?? {}), nameOf(to ?? {}));
  return (
    <p lang={nameLang(to ?? from ?? {})}>
      {pieces.map(({ kind, text }, index) => {
        const words = text.split(VARIABLE).map((part) =>
          VARIABLE.test(part) ? (
            <i key={part} class="change__variable">
              {part.slice(1, -1)}
            </i>
          ) : (
            part
          ),
        );
        const key = `${index}${kind}`;
        if (kind === "same") {
          return <span key={key}>{words}</span>;
        }
        return kind === "old" ? <del key={key}>{words}</del> : <ins key={key}>{words}</ins>;
      })}
    </p>
  );
}
