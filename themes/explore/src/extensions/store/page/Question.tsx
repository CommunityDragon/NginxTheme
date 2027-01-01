// The question before something is added, updated or removed: a sheet that names what the
// extension wants, or asks what should happen to what it saved.
import type { FunctionComponent } from "preact";
import type { PageExt } from "../../../api";
import { Tearsheet } from "../../../components/Tearsheet";
import type { SheetSwitch } from "../../../lib/sheet-switch";
import { ExtensionIcon } from "../components/ExtensionIcon";
import { type Question as Asked, question, remove } from "../state/actions";
import { addExtension } from "../state/added";
import { textIn } from "../state/entry";
import { MayDo } from "./MayDo";

export interface QuestionProps {
  ext: PageExt;
  sheet: SheetSwitch;
}

export const Question: FunctionComponent<QuestionProps> = ({ ext, sheet }) => {
  const { t } = ext;
  const asked = question.value;
  const name = asked ? textIn(asked.entry.name) : "";
  return (
    <Tearsheet
      label={asked ? t(`question.${asked.kind}`, { name }) : ""}
      size="narrow"
      isOpen={asked !== null && sheet.isOpen.value}
      onClose={sheet.close}
      footer={asked && <Answers ext={ext} sheet={sheet} asked={asked} />}
    >
      {asked && (
        <div class="store-question">
          <ExtensionIcon entry={asked.entry} size={48} />
          <div>
            <p>{t(`question.${asked.kind}Text`)}</p>
            {asked.kind !== "remove" && (
              <MayDo t={t} permissions={asked.permissions} hosts={asked.hosts} />
            )}
          </div>
        </div>
      )}
    </Tearsheet>
  );
};

/** each does what it says and closes the sheet */
function Answers({ ext: { t }, sheet, asked }: QuestionProps & { asked: Asked }) {
  const { entry, kind } = asked;
  const answer = (action: () => void) => () => {
    action();
    sheet.close();
  };
  return (
    <div class="store-question__answers">
      <button type="button" class="btn" onClick={sheet.close}>
        {t("question.cancel")}
      </button>
      {kind === "remove" ? (
        <>
          <button type="button" class="btn" onClick={answer(() => remove(entry, false))}>
            {t("question.keepData")}
          </button>
          <button type="button" class="btn primary" onClick={answer(() => remove(entry, true))}>
            {t("question.dropData")}
          </button>
        </>
      ) : (
        <button type="button" class="btn primary" onClick={answer(() => addExtension(entry))}>
          {t(kind === "add" ? "add" : "update")}
        </button>
      )}
    </div>
  );
}

if (import.meta.env.MODE === "development") {
  Question.displayName = "Question";
}
