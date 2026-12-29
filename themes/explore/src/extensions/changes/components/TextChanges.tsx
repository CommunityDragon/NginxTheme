// The new, changed and removed texts of a patch, by what they are about.
import type { FunctionComponent } from "preact";
import { NoMatch } from "../../../components/NoMatch";
import type { Translate } from "../../../lib/dict";
import { EVERY_TEXT } from "../state/address";
import type { Changes, Status } from "../state/changes";
import { TextFilterBar } from "./TextFilterBar";
import { TextGroupSection } from "./TextGroupSection";

/** TextChanges's props */
export interface TextChangesProps {
  t: Translate;
  changes: Changes;
}

/** the filters and a section for each group; as high as the window from the start */
export const TextChanges: FunctionComponent<TextChangesProps> = ({ t, changes }) => (
  <div class="changes-texts">
    {!isWithout(changes.texts.status.value) && <TextFilterBar t={t} changes={changes} />}
    <Texts t={t} changes={changes} />
  </div>
);

if (import.meta.env.MODE === "development") {
  TextChanges.displayName = "TextChanges";
}

/** there is nothing to filter, and nothing on its way */
const isWithout = (status: Status) => status === "none" || status === "failed";

/** cards while the texts are on their way */
const CARDS = ["a", "b", "c"];

function Texts({ t, changes }: TextChangesProps) {
  const { status, sections, lang, again } = changes.texts;
  const { group, fate, hasGenerated } = changes.picks.value.texts ?? EVERY_TEXT;
  const word = changes.filter.value.trim();

  switch (status.value) {
    case "waiting":
      return (
        <div class="changes-group" role="status" aria-busy="true" aria-label={t("loading")}>
          <div class="changes-texts__blank" />
          <div class="changes-cards">
            {CARDS.map((card) => (
              <div key={card} class="changes-card changes-card--empty" />
            ))}
          </div>
        </div>
      );
    case "none":
      return <p class="changes-none">{t("noTexts")}</p>;
    case "failed":
      return (
        <div class="list-none" role="status">
          <p>{t("failed")}</p>
          <button type="button" class="btn" onClick={again}>
            {t("again")}
          </button>
        </div>
      );
  }

  if (sections.value.length === 0) {
    const isNarrowed = word !== "" || group !== "" || fate !== "";
    return isNarrowed ? (
      <NoMatch text={t("noTextFits")} clear={t("allTexts")} onClear={showAll} />
    ) : (
      <p class="changes-none">{t("noTexts")}</p>
    );
  }
  return sections.value.map((section) => (
    <TextGroupSection
      key={`${section.group}/${group}/${fate}/${hasGenerated}/${word}`}
      t={t}
      section={section}
      isAlone={group !== ""}
      word={word}
      lang={lang.value}
    />
  ));

  function showAll() {
    changes.type("");
    changes.narrowTexts(EVERY_TEXT);
  }
}
