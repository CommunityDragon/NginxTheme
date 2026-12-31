// The texts about champions, items, runes …: a card with what each belongs to on the left.
import type { FunctionComponent } from "preact";
import { useMemo, useState } from "preact/hooks";
import { modeName } from "../../../lib/changes/names";
import type { Translate } from "../../../lib/dict";
import { smallPicture } from "../../../lib/small-picture";
import { modeOfItem } from "../state/names";
import { firstRows, type TextCard, type TextPart, type TextSection } from "../state/text-sections";
import { ChangedText } from "./ChangedText";
import { groupTitle } from "./TextFilterBar";

/** TextGroupSection's props */
export interface TextGroupSectionProps extends TextLook {
  section: TextSection;
  /** no other group shows */
  isAlone: boolean;
}

/** how every text of the page is drawn */
interface TextLook {
  t: Translate;
  /** what is looked for */
  word: string;
  /** the texts' lang attribute when they are not in the page's language */
  lang?: string;
}

/** rows drawn at once: a few of each group, or a page of the picked one */
const FEW = 15;
const PAGE = 60;

/** the group's name over its cards; more rows come with a click */
export const TextGroupSection: FunctionComponent<TextGroupSectionProps> = (props) => {
  const { t, section, isAlone, word, lang } = props;
  const { group, count, rowCount, cards } = section;
  const [limit, setLimit] = useState(isAlone ? PAGE : FEW);
  const shown = useMemo(() => firstRows(cards, limit), [cards, limit]);
  const left = rowCount - limit;

  return (
    <section class="changes-group">
      <h3>
        {groupTitle(group, t)} <span class="num">{count.toLocaleString(window.CD.lang)}</span>
      </h3>
      <div class="changes-cards">
        {shown.map((card) => (
          <Card
            key={card.id}
            t={t}
            card={card}
            isItems={group === "items"}
            word={word}
            lang={lang}
          />
        ))}
      </div>
      {left > 0 && (
        <button type="button" class="btn changes-card__more" onClick={() => setLimit(limit + PAGE)}>
          {t("showMore", { n: Math.min(left, PAGE) })}
        </button>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  TextGroupSection.displayName = "TextGroupSection";
}

/** a champion's name over the texts, or only the texts */
function Card({ t, card, isItems, word, lang }: TextLook & { card: TextCard; isItems: boolean }) {
  const { title, mode, parts } = card;
  return (
    <article class="changes-card changes-entry">
      {title && (
        <header class="changes-entry__header">
          {title.picture && <img src={smallPicture(title.picture, 80)} alt="" loading="lazy" />}
          <h4>{title.name}</h4>
          {mode && <span class="change__mode">{modeName(mode, t)}</span>}
        </header>
      )}
      {parts.map((part) => (
        <div key={part.id} class="changes-part">
          <PartTitle t={t} part={part} isItem={isItems} />
          <div class="changes-part__rows">
            {part.rows.map((row) => (
              <ChangedText
                key={`${row.fate}${row.keys[0]}`}
                t={t}
                row={row}
                word={word}
                lang={lang}
              />
            ))}
          </div>
        </div>
      ))}
    </article>
  );
}

/** "Q Orb of Deception", "Infinity Edge"; nothing for texts that belong to nothing with a name */
function PartTitle({ t, part, isItem }: { t: Translate; part: TextPart; isItem: boolean }) {
  const { id, title, slot } = part;
  if (!title && !slot) {
    return null;
  }
  const mode = isItem ? modeOfItem(Number(id)) : "";
  return (
    <div class="changes-part__name">
      {title?.picture && <img src={smallPicture(title.picture, 80)} alt="" loading="lazy" />}
      {slot && <kbd>{slot}</kbd>}
      <span class={title?.isNumber ? "changes-text__none" : undefined}>{title?.name}</span>
      {mode && <span class="change__mode">{modeName(mode, t)}</span>}
    </div>
  );
}
