// The question before something is added, updated or removed: a dialog that names what the
// extension wants, or asks what should happen to what it saved.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { PageExt } from "../../../api";
import { ExtensionIcon } from "../components/ExtensionIcon";
import { question, remove } from "../state/actions";
import { addExtension } from "../state/added";
import { textIn } from "../state/entry";
import { MayDo } from "./MayDo";

export interface QuestionProps {
  ext: PageExt;
}

export const Question: FunctionComponent<QuestionProps> = ({ ext }) => {
  const { t } = ext;
  const dialog = useRef<HTMLDialogElement>(null);
  const asked = question.value;

  useLayoutEffect(() => {
    if (asked) {
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
    }
  }, [asked]);

  const close = () => {
    question.value = null;
  };
  const answer = (action: () => void) => () => {
    action();
    close();
  };
  if (!asked) {
    return <dialog ref={dialog} class="store-question" />;
  }

  const { entry, kind } = asked;
  const name = textIn(entry.name);
  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a press beside the dialog; Esc and Cancel close it for keyboards
    <dialog
      ref={dialog}
      class="store-question glass"
      aria-labelledby="storeQuestion"
      onClose={close}
      onClick={(event) => event.target === dialog.current && close()}
    >
      <div>
        <ExtensionIcon entry={entry} size={48} />
        <h2 id="storeQuestion">{t(`question.${kind}`, { name })}</h2>
        <p>{t(`question.${kind}Text`)}</p>
        {asked.kind !== "remove" && (
          <MayDo t={t} permissions={asked.permissions} hosts={asked.hosts} />
        )}
        <div class="store-question__answers">
          <button type="button" class="btn" onClick={close}>
            {t("question.cancel")}
          </button>
          {asked.kind === "remove" ? (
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
      </div>
    </dialog>
  );
};

if (import.meta.env.MODE === "development") {
  Question.displayName = "Question";
}
