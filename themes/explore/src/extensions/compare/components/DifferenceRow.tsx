// One value that is different: the way to it, and what it was and is now.
import type { FunctionComponent } from "preact";
import { JsonBlock } from "../../../components/JsonBlock";
import type { Translate } from "../../../lib/dict";
import { wordDiff } from "../../../lib/word-diff";
import type { Difference, Side } from "../../../workers/compare/protocol";

/** DifferenceRow's props */
export interface DifferenceRowProps {
  t: Translate;
  difference: Difference;
}

/** the last name of the way is the value's own */
export const DifferenceRow: FunctionComponent<DifferenceRowProps> = ({ t, difference }) => {
  const { path, before, after } = difference;
  const isText = before?.shape === "words" && after?.shape === "words";
  const isWide = isText || before?.shape === "object" || after?.shape === "object";
  return (
    <div class={isWide ? "difference is-wide" : "difference"}>
      {path.length > 0 && (
        <dt>
          {path.slice(0, -1).map((name, index) => (
            <span key={`${index}${name}`}>{name} › </span>
          ))}
          <b>{path.at(-1)}</b>
        </dt>
      )}
      <dd>
        {isText ? (
          <Words before={before.text} after={after.text} />
        ) : (
          <>
            {before && <Value t={t} side={before} isOld />}
            {before && after && !isWide && (
              <svg class="i sm" viewBox="0 0 24 24" role="img" aria-label={t("to")}>
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            )}
            {after && <Value t={t} side={after} />}
          </>
        )}
      </dd>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  DifferenceRow.displayName = "DifferenceRow";
}

/** one side: a value as it is, an object folded up */
function Value({ t, side, isOld }: { t: Translate; side: Side; isOld?: boolean }) {
  const text = side.isCut ? `${side.text} …` : side.text;
  if (side.shape === "object") {
    return (
      <details class={isOld ? "difference__object is-removed" : "difference__object is-added"}>
        <summary>{t(isOld ? "showOld" : "showNew")}</summary>
        <JsonBlock src={text} />
      </details>
    );
  }
  return isOld ? <del>{text || '""'}</del> : <ins>{text || '""'}</ins>;
}

/** the new sentence with what is gone crossed out */
function Words({ before, after }: { before: string; after: string }) {
  return (
    <p>
      {wordDiff(before, after).map(({ kind, text }, index) => {
        const key = `${index}${kind}`;
        if (kind === "same") {
          return <span key={key}>{text}</span>;
        }
        return kind === "old" ? <del key={key}>{text}</del> : <ins key={key}>{text}</ins>;
      })}
    </p>
  );
}
