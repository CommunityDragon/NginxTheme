// One text of the game: a new or removed one as it is read, a changed one as it was beside how it is now,
// with the words marked that are different. Its key is under it, to copy.
import type { FunctionComponent } from "preact";
import { useMemo, useState } from "preact/hooks";
import { GameText } from "../../../components/GameText";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { textOf } from "../../../lib/game-text";
import { highlight } from "../../../lib/highlight";
import { tidied } from "../state/text-markup";
import type { TextRow } from "../state/text-sections";
import { type SidePiece, textSides } from "../state/text-sides";

/** ChangedText's props */
export interface ChangedTextProps {
  t: Translate;
  row: TextRow;
  /** what is looked for */
  word: string;
  lang?: string;
}

/** a dot in front says what happened to it, as with the files */
export const ChangedText: FunctionComponent<ChangedTextProps> = ({ t, row, word, lang }) => {
  const { fate, from, to, keys } = row;
  const markup = tidied(to || from);
  return (
    <div class={`changes-text is-${fate}`}>
      <span class="changes-header__label">{t(fate)}</span>
      {fate === "changed" ? (
        <Sides t={t} from={from} to={to} word={word} lang={lang} />
      ) : (
        <div class="changes-text__words">
          {markup ? (
            <GameText
              markup={markup}
              lang={lang}
              number={({ children }) => textOf(children)}
              words={(text) => <Words text={text} word={word} />}
            />
          ) : (
            <span class="changes-text__none">{t("emptyText")}</span>
          )}
        </div>
      )}
      <Keys t={t} keys={keys} word={word} />
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ChangedText.displayName = "ChangedText";
}

/** what the game fills in: "@TotalDamage@" */
const VARIABLE = /(@[^@\s]+@)/;

/** text with its variables, and with what is looked for, marked */
function Words({ text, word }: { text: string; word: string }) {
  return (
    <>
      {text.split(VARIABLE).map((part, index) =>
        VARIABLE.test(part) ? (
          <i key={`${index}`} class="change__variable">
            {highlight(part.slice(1, -1), word)}
          </i>
        ) : (
          highlight(part, word)
        ),
      )}
    </>
  );
}

/** Sides's props */
interface SidesProps extends Omit<ChangedTextProps, "row"> {
  from: string;
  to: string;
}

/** both versions beside each other; on a phone one under the other, the old one only where it differs */
function Sides({ t, from, to, word, lang }: SidesProps) {
  const { old, now } = useMemo(() => textSides(from, to), [from, to]);
  return (
    <div class="changes-text__sides">
      <Side title={t("before")} pieces={old} mark="del" word={word} lang={lang} />
      <Side title={t("now")} pieces={now} mark="ins" word={word} lang={lang} />
    </div>
  );
}

/** Side's props */
interface SideProps {
  title: string;
  pieces: SidePiece[];
  /** what stands around the words of this side only */
  mark: "del" | "ins";
  word: string;
  lang?: string;
}

function Side({ title, pieces, mark: Mark, word, lang }: SideProps) {
  return (
    <div class="changes-text__side">
      <span class="changes-text__when">{title}</span>
      <p class="text-diff" lang={lang}>
        {pieces.map(({ kind, text }, index) => {
          const words = <Words text={text} word={word} />;
          const key = `${index}`;
          if (kind === "only") {
            return <Mark key={key}>{words}</Mark>;
          }
          return kind === "far" ? (
            <span key={key} class="changes-text__far">
              <span>{words}</span>
            </span>
          ) : (
            <span key={key}>{words}</span>
          );
        })}
      </p>
    </div>
  );
}

/** the first key, and the others that have the same text on request */
function Keys({ t, keys, word }: { t: Translate; keys: string[]; word: string }) {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? keys : keys.slice(0, 1);
  return (
    <div class="changes-text__keys">
      {shown.map((key) => (
        <button
          key={key}
          type="button"
          class="changes-text__key"
          data-copy={key}
          title={t("copyKey")}
        >
          <span>{highlight(key, word)}</span>
          <Icon name="copy" class="sm" />
        </button>
      ))}
      {shown.length < keys.length && (
        <button
          type="button"
          class="changes-text__more num"
          title={t("showAll", { n: keys.length })}
          onClick={() => setIsAll(true)}
        >
          {`+${(keys.length - 1).toLocaleString(window.CD.lang)}`}
        </button>
      )}
    </div>
  );
}
